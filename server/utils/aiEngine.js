const { ChatAnthropic } = require("@langchain/anthropic");
const { TavilySearchResults } = require("@langchain/community/tools/tavily_search");
const { AgentExecutor, createToolCallingAgent } = require("langchain/agents");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { tool } = require("@langchain/core/tools");
const { z } = require("zod");

const { mathSympyTool } = require("../tools/mathTool");
const ChatMessage = require("../models/ChatMessage");
const ChatSession = require("../models/ChatSession");

// ─────────────────────────────────────────────
// 1. MEMORY LOADER
//    Pulls the last N messages for this session
//    and converts them into LangChain message objects.
// ─────────────────────────────────────────────
async function loadSessionMemory(sessionId, limit = 20) {
  const rows = await ChatMessage.findAll({
    where: { sessionId },
    order: [["createdAt", "ASC"]],
    limit,
  });

  return rows.map((row) =>
    row.sender === "human"
      ? new HumanMessage(row.messageText)
      : new AIMessage(row.messageText)
  );
}

// ─────────────────────────────────────────────
// 2. RAG LOOKUP TOOL (injected as an agent tool)
//    The agent calls this when it decides it needs
//    to search indexed course documents.
//    Wire in your actual vector store here.
// ─────────────────────────────────────────────
function buildRagTool(vectorStore /* your pgvector / pinecone / etc. instance */) {
  return tool(
    async ({ query }) => {
      if (!vectorStore) {
        return "No document index is currently available for this session.";
      }
      // Replace the line below with your actual similarity search call.
      // e.g. const results = await vectorStore.similaritySearch(query, 4);
      const results = await vectorStore.similaritySearch(query, 4);
      if (!results || results.length === 0) {
        return "No relevant passages found in the course documents.";
      }
      return results
        .map((r, i) => `[Passage ${i + 1}] (source: ${r.metadata?.source ?? "unknown"})\n${r.pageContent}`)
        .join("\n\n");
    },
    {
      name: "rag_document_lookup",
      description:
        "Search indexed course documents and past exam papers for relevant content. " +
        "Use this when the student asks about a topic that may be covered in their study materials.",
      schema: z.object({
        query: z.string().describe("The search query to find relevant document passages"),
      }),
    }
  );
}

// ─────────────────────────────────────────────
// 3. PERSISTENCE
//    Saves human question and AI answer to DB
//    so future calls can load them as memory.
// ─────────────────────────────────────────────
async function persistMessages(sessionId, humanText, aiText) {
  await ChatMessage.bulkCreate([
    { sessionId, sender: "human", messageText: humanText },
    { sessionId, sender: "ai",    messageText: aiText    },
  ]);
}

// ─────────────────────────────────────────────
// 4. MAIN ENGINE
// ─────────────────────────────────────────────

/**
 * @param {string} studentQuestion  - The student's raw question text
 * @param {string} sessionId        - UUID of the ChatSession
 * @param {object} [options]
 * @param {object} [options.vectorStore]  - Your vector store instance (optional)
 * @param {boolean} [options.persist]     - Whether to save messages to DB (default: true)
 */
async function runBrainEngine(studentQuestion, sessionId, options = {}) {
  const { vectorStore = null, persist = true } = options;

  try {
    // ── Load session context (title helps the agent understand scope) ──
    const session = await ChatSession.findByPk(sessionId);
    const sessionTitle = session?.title ?? "Study Session";

    // ── Load conversation history ──
    const history = await loadSessionMemory(sessionId);

    // ── Build tool list ──
    const searchTool = new TavilySearchResults({ maxResults: 3 });
    const ragTool = buildRagTool(vectorStore);
    const tools = [mathSympyTool, searchTool, ragTool];

    // ── Model ──
    const model = new ChatAnthropic({
      modelName: "claude-3-5-sonnet-20241022",
      temperature: 0.1,
    });

    // ── Prompt ──
    // chat_history is populated by the loaded session memory.
    // The agent_scratchpad holds tool call / tool result loops.
    const prompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        `You are an expert AI tutor for a Concours (competitive exam) preparation platform.

SESSION CONTEXT
--------------
Session title : {sessionTitle}
Session ID    : {sessionId}

You are aware of the full conversation history in this session.
Always read the history before answering to avoid repeating yourself or contradicting prior explanations.

TOOLS AT YOUR DISPOSAL
-----------------------
1. rag_document_lookup  — Search the student's indexed course materials and past exam papers.
   Use this FIRST whenever the question could be answered from study documents.
   
2. sympy_math_solver — For any algebra, calculus, equation solving, or heavy arithmetic.
   Always call this for maths, then walk through the result step-by-step for the student.
   
3. tavily_search — Live web search for recent facts, definitions, or topics not in course documents.
   Use this as a fallback when RAG returns nothing useful.

RESPONSE GUIDELINES
-------------------
- Answer confidently even when no document is passed; use your knowledge + tools.
- For maths: tool first, then a clear pedagogical breakdown of every step.
- Keep explanations concise but thorough. Use structured formatting when it helps.
- Never hallucinate document content. If a topic is not in the retrieved passages, say so clearly.`,
      ],

      // ── Injected conversation history ──
      new MessagesPlaceholder("chat_history"),

      // ── Current human turn ──
      ["human", "{input}"],

      // ── Agent scratchpad (tool calls) ──
      new MessagesPlaceholder("agent_scratchpad"),
    ]);

    // ── Agent + executor ──
    const agent = await createToolCallingAgent({ llm: model, tools, prompt });
    const executor = new AgentExecutor({ agent, tools, verbose: true });

    // ── Run ──
    const response = await executor.invoke({
      input: studentQuestion,
      sessionId,
      sessionTitle,
      chat_history: history, // ← real memory injected here
    });

    const answerText = response.output;

    // ── Persist ──
    if (persist && sessionId) {
      await persistMessages(sessionId, studentQuestion, answerText);
    }

    return { success: true, answer: answerText };

  } catch (error) {
    console.error("[BrainEngine] Error:", error);
    return { success: false, error: error.message };
  }
}

module.exports = { runBrainEngine };