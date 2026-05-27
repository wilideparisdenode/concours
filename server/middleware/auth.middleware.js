const jwt = require("jsonwebtoken");
const {userSchema} = require("../models/user.model");
const AsyncHandle = require("express-async-handler");
const {config}=require("dotenv");
const logger = require("../utils/logger");
config();
const protect = AsyncHandle(async (req, res, next) => {
    let token;
    if (req.cookies.token) {
        try {
            token= req.cookies.token;
            const {user} = jwt.verify(token, process.env.JWT_SECRETE);
            // logger.info(JSON.stringify(decoded))
            const User = await userSchema.findOne({ where: { id: user.id } }); // Use _id for Mongoose
            if (!User) { 
                return res.status(401).send("Not authorized, user not found");
            }
            req.user = User;
            next(); 
        } catch (err) {
            console.log(err);
            res.status(401).send("Not authorized, token failed");
        }
    } else {
        res.status(401).send("Not authorized, no token");
    }
});

// Admin middleware
// const isAdmin = (req, res, next) => {
//     if (req.user && req.user.isAdmin) {
//         next();
//     } else {
//         res.status(403).send("Not authorized as admin");
//     }
// };

module.exports = { protect };