/**
 * brainEngine.js  (updated)
 *
 * Changes from v1:
 *  - No longer requires caller to pass vectorStore — it fetches it from ragIndexer
 *  - RAG tool does similarity search against pgvector (real implementation)
 *  - Optional category_id filter: only searches docs from the student's category
 */

const { ChatAnthropic } = require("@langchain/anthropic");
const { TavilySearchResults } = require("@langchain/community/tools/tavily_search");
const { AgentExecutor, createToolCallingAgent } = require("langchain/agents");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { tool } = require("@langchain/core/tools");
const { z } = require("zod");

const { mathSympyTool } = require("../tools/mathTool");
const { getVectorStore } = require("../services/ragIndexer");
const ChatMessage  = require("../models/ChatMessage");
const ChatSession  = require("../models/ChatSession");

// ─────────────────────────────────────────────────────────────────────────────
// 1. MEMORY LOADER
// ─────────────────────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────────────────────
// 2. RAG TOOL
//    Searches pgvector for relevant document chunks.
//    Accepts an optional category_id to scope results to specific course material.
// ─────────────────────────────────────────────────────────────────────────────
function buildRagTool(category_id = null) {
  return tool(
    async ({ query }) => {
      try {
        const store = await getVectorStore();

        // Filter by category if provided — searches only relevant course docs
        const filter = category_id
          ? { category_id: String(category_id) }
          : undefined;

        const results = await store.similaritySearch(query, 4, filter);

        if (!results || results.length === 0) {
          return "No relevant passages found in the indexed course documents for this query.";
        }

        return results
          .map((r, i) =>
            `[Passage ${i + 1}] Source: ${r.metadata?.fileName ?? "unknown"}\n${r.pageContent}`
          )
          .join("\n\n---\n\n");

      } catch (err) {
        return `RAG lookup failed: ${err.message}. Try web search instead.`;
      }
    },
    {
      name: "rag_document_lookup",
      description:
        "Search the student's indexed course documents and past exam papers for relevant content. " +
        "Always try this FIRST for any subject-matter question before using web search.",
      schema: z.object({
        query: z.string().describe("Natural language query to search course documents"),
      }),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PERSISTENCE
// ─────────────────────────────────────────────────────────────────────────────
async function persistMessages(sessionId, humanText, aiText) {
  await ChatMessage.bulkCreate([
    { sessionId, sender: "human", messageText: humanText },
    { sessionId, sender: "ai",    messageText: aiText },
  ]);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. MAIN ENGINE
//
// @param {string} studentQuestion  - The student's question
// @param {string} sessionId        - UUID of the ChatSession
// @param {object} [options]
// @param {string|null} [options.category_id]  - Optional: scope RAG to one category
// @param {boolean}     [options.persist]       - Save messages to DB (default: true)
// ─────────────────────────────────────────────────────────────────────────────
async function runBrainEngine(studentQuestion, sessionId, options = {}) {
  const { category_id = null, persist = true } = options;

  try {
    // ── Session metadata ──
    const session = await ChatSession.findByPk(sessionId);
    const sessionTitle = session?.title ?? "Study Session";

    // ── Load conversation history ──
    const history = await loadSessionMemory(sessionId);

    // ── Build tools ──
    const searchTool = new TavilySearchResults({ maxResults: 3 });
    const ragTool    = buildRagTool(category_id);
    const tools      = [ragTool, mathSympyTool, searchTool];

    // ── Model ──
    const model = new ChatAnthropic({
      modelName: "claude-3-5-sonnet-20241022",
      temperature: 0.1,
    });

    // ── Prompt ──
    const prompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        `You are an expert AI tutor for a Concours (competitive exam) preparation platform.

SESSION CONTEXT
--------------
Session title : {sessionTitle}
Session ID    : {sessionId}

You have access to the full conversation history for this session.
Read it carefully before answering to stay consistent and avoid repetition.

TOOL USAGE PRIORITY
--------------------
1. rag_document_lookup  — ALWAYS try this first for any subject-matter question.
   It searches the student's actual course documents and past exam papers.
   Cite the source passage when you use it.
   
2. sympy_math_solver — For algebra, calculus, equation solving, or heavy arithmetic.
   Call this for any maths, then write a clear step-by-step explanation of the result.
   
3. tavily_search — Use as a fallback only when RAG returns no useful result,
   or when the student explicitly asks about news / current events.

ANSWER QUALITY
--------------
- You can answer confidently even with no documents — use your knowledge + tools.
- For maths: tool first, then a pedagogical breakdown every time.
- Cite retrieved passages naturally: "According to your course notes on [topic]..."
- Be thorough but structured. Use numbered steps for procedures.
- Never invent document content. If a topic is absent from retrieved passages, say so.`,
      ],
      new MessagesPlaceholder("chat_history"),
      ["human", "{input}"],
      new MessagesPlaceholder("agent_scratchpad"),
    ]);

    // ── Agent ──
    const agent    = await createToolCallingAgent({ llm: model, tools, prompt });
    const executor = new AgentExecutor({ agent, tools, verbose: true });

    // ── Run ──
    const response = await executor.invoke({
      input: studentQuestion,
      sessionId,
      sessionTitle,
      chat_history: history,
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
