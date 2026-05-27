const { mathSympyTool } = require("./tools/mathTool");

(async () => {
  console.log("Testing SymPy with a complex calculus integration question...");
  
  // We pass 'integrate(x * cos(x), x)' directly into our engine string variable
  const response = await mathSympyTool.func("integrate(x * cos(x), x)");
  
  console.log("\n--- CALCULUS ENGINE RESPONSE RECEIVED ---");
  console.log(response);
})();