import sys
import json
import traceback
from sympy import sympify, solve, simplify, latex, symbols

def process_symbolic_math():
    try:
        # 1. Read the input incoming payload stream from Node.js standard input
        input_data = sys.stdin.read().strip()
        if not input_data:
            print(json.dumps({"success": False, "error": "No math expression received"}))
            return
            
        payload = json.loads(input_data)
        expression_str = payload.get("expression", "")

        # 2. Automatically declare standard mathematical variable symbols
        # This makes sure SymPy understands equations with x, y, z, t out of the box
        x, y, z, t = symbols('x y z t')

        # 3. Parse the raw text string into a native SymPy mathematical expression object
        parsed_expr = sympify(expression_str)
        
        # 4. Process the evaluation based on structural intent
        if "=" in expression_str or "==" in expression_str:
            # Reformat text if they passed "x^2 - 4 = 0" split it cleanly
            clean_expr = expression_str.split("=")[0].strip()
            raw_solution = solve(sympify(clean_expr))
        else:
            # Smart Fallback: Try to solve for 0 first (find the roots).
            # If it can't be solved or lacks variables, handle it smoothly by falling back to simplify.
            try:
                solved_roots = solve(parsed_expr)
                if solved_roots:
                    raw_solution = solved_roots
                else:
                    raw_solution = simplify(parsed_expr)
            except Exception:
                # If solving throws an error (e.g. evaluating a static expression), just simplify it
                raw_solution = simplify(parsed_expr)

        # 5. Build a structured JSON response object
        response = {
            "success": True,
            "expression_evaluated": str(parsed_expr),
            "raw_result": str(raw_solution),
            "latex_result": latex(raw_solution) # Beautiful formatting for your frontend later!
        }
        
        # Print the string data back to Node via standard output channel
        print(json.dumps(response))

    except Exception as e:
        # If SymPy hits a syntax wall, return the exact traceback error inside the JSON
        print(json.dumps({
            "success": False, 
            "error": str(e),
            "details": traceback.format_exc()
        }))

if __name__ == "__main__":
    process_symbolic_math()