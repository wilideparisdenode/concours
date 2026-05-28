const { runBrainEngine } = require("../utils/aiEngine");
const logger = require("../utils/logger");

async function handleStudentChat(req, res) {
  try {
    const { question, history, documentContext } = req.body;

    // 1. Fail-safe validation checks
    if (!question) {
      return res.status(400).json({
        success: false,
        message: "Your request must include a student question string."
      });
    }

    logger.info(`Incoming Concours Chat Request received. Processing prompt...`);

    // 2. Format the history array for LangChain's message expectations if it exists
    // Expected format: [{ role: "human", text: "..." }, { role: "ai", text: "..." }]
    const formattedHistory = history || [];

    // 3. Hand off execution tracking directly to our multi-tool LangChain engine
    const engineResult = await runBrainEngine(question, documentContext, formattedHistory);

    if (!engineResult.success) {
      logger.error(`Brain Engine failed processing request: ${engineResult.error}`);
      return res.status(500).json({
        success: false,
        message: "The AI engine ran into an internal processing roadblock.",
        error: engineResult.error
      });
    }

    // 4. Return the complete, beautifully formatted analytical solution string
    return res.status(200).json({
      success: true,
      answer: engineResult.answer
    });

  } catch (error) {
    logger.error(`Critical error caught inside Chat Controller: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Internal server error within the chat routing layer.",
      error: error.message
    });
  }
}

async function createChatSession(req,res){
  
}
module.exports = { handleStudentChat };