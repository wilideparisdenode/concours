const { config } = require("dotenv");
config();

const express = require("express");
const morgan = require("morgan");
const logger = require("./utils/logger");
const { connectDB } = require("./utils/db");
const userRouter = require("./routes/user.routes");
const cookieParser=require("cookie-parser")
const app = express();
const docRouter=require("./routes/document.route");
connectDB();
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Fixed deprecated warning

app.use(morgan("dev")); // Fixed fatal empty call crash

app.use("/user", userRouter);
app.use("/documents",docRouter)
app.use((err, req, res, next) => {
  logger.error("Unhandled API Boundary Crash", {
    message: err.message,
    stack: err.stack,
    path: req.originalUrl
  });
  return res.status(500).json({ success: false, error: "Internal Server Error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  logger.info(`Express gateway online and listening`, { port: PORT });
});