const {  create_user,login,logout}=require("../controllers/user.controller");
const {protect}=require("../middleware/auth.middleware")
const express=require("express");

const userRouter=express.Router();

userRouter.post("/register",create_user);
userRouter.post("/login",login);
userRouter.post("/logout",protect,logout);

module.exports=userRouter