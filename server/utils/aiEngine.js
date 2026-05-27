const { ChatAnthropic } = require("@langchain/anthropic");
const { TavilySearchResults } = require("@langchain/community/tools/tavily_search");
const { AgentExecutor, createToolCallingAgent } = require("langchain/agents"); // 🧠 Updated to createToolCallingAgent
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { mathSympyTool } = require("../tools/mathTool");

async function runBrainEngine(studentQuestion, baseDocumentContext = "") {
  try {
    const model = new ChatAnthropic({
      modelName: "claude-3-5-sonnet-20241022",
      temperature: 0.1,
    });

    const searchTool = new TavilySearchResults({ maxResults: 3 });
    const tools = [mathSympyTool, searchTool];

    const prompt = ChatPromptTemplate.fromMessages([
      ["system", `You are the master engine brain of a highly advanced Concours Exam Preparation Platform.
      You have access to local parsed database documents and two core tools: a web search tool (Tavily) and a Python SymPy symbolic math solver.
      
      CRITICAL INSTRUCTIONS FOR MATHEMATICS:
      - If the user query requires any algebraic reduction, equation solving, calculus, or heavy numerical processing, you MUST pass the formula to 'sympy_math_solver' first.
      - Once you receive the raw output string from SymPy, your job is to break it down and display a brilliant, pedagogical, step-by-step breakdown explaining HOW the math works.
      
      Here is the local document context retrieved via our RAG database for this student query:
      ---
      ${baseDocumentContext}
      ---`],
      ["human", "{input}"],
      new MessagesPlaceholder("agent_scratchpad"),
    ]);

    // 🚀 Clean, explicit tool-calling construction
    const agent = await createToolCallingAgent({
      llm: model,
      tools,
      prompt,
    });
    
    const executor = new AgentExecutor({
      agent,
      tools,
      verbose: true, // Watch Claude pull the levers in real-time in your console!
    });

    const response = await executor.invoke({
      input: studentQuestion,
    });

    return {
      success: true,
      answer: response.output,
    };

  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = { runBrainEngine };