const { DynamicTool } = require("@langchain/core/tools");
const { spawn } = require("child_process");
const path = require("path");
const logger = require("../utils/logger"); // Your custom logger tool

const mathSympyTool = new DynamicTool({
  name: "sympy_math_solver",
  description: `Use this tool to solve or simplify complex mathematical expressions, algebra, calculus equations, limits, derivatives, integration, and matrices. Input must be a valid raw python-readable mathematical string (e.g., 'x**2 - 5*x + 6' or 'sin(x)').`,
  
  func: async (inputExpression) => {
    return new Promise((resolve) => {
      logger.info(`AI invoking SymPy core engine wrapper for: [ ${inputExpression} ]`);

      // 1. Resolve the path to our sibling Python file safely
      const scriptPath = path.join(__dirname, "math_solver.py");
      
      // 2. Spawn the isolated Python background sub-process
      // NOTE: Use "python" or "python3" depending on your server machine environment setup
      const pythonProcess = spawn("/home/wilofo/miniconda3/bin/python3", [scriptPath]);
      let outputBuffer = "";
      let errorBuffer = "";

      // 3. Write the JSON payload to the Python standard input stream channel
      const payload = JSON.stringify({ expression: inputExpression });
      pythonProcess.stdin.write(payload);
      pythonProcess.stdin.end(); // Close the write boundary so Python knows to execute

      // 4. Listen for data coming back from the Python execution context
      pythonProcess.stdout.on("data", (chunk) => {
        outputBuffer += chunk.toString();
      });

      // 5. Catch runtime system or dependency execution crashes
      pythonProcess.stderr.on("data", (chunk) => {
        errorBuffer += chunk.toString();
      });

      // 6. Handle process conclusion
      pythonProcess.on("close", (code) => {
        if (code !== 0) {
          logger.error(`Python system execution failure. Process exited with code ${code}`);
          resolve(`System execution error parsing the mathematics equation: ${errorBuffer}`);
          return;
        }

        try {
          // Parse the incoming string package back into a JavaScript JSON object
          const resultData = JSON.parse(outputBuffer.strip || outputBuffer);
          
          if (!resultData.success) {
            resolve(`SymPy mathematical parsing failure: ${resultData.error}`);
          } else {
            // Return the results cleanly into the LangChain scratchpad layer
            resolve(`Mathematical Evaluation Successful! 
            Raw Solution Value: ${resultData.raw_result}
            LaTeX Visual Presentation String: ${resultData.latex_result}`);
          }
        } catch (parseError) {
          logger.error("Failed to parse output string from Python script execution context.");
          resolve(`Internal pipeline failure reading math evaluation outputs: ${outputBuffer}`);
        }
      });
    });
  },
});

module.exports = { mathSympyTool };