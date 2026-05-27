const {userSchema}=require("../models/user.model");
const {type_user,login_user}=require("../utils/types");
const {hash,genSalt,compare}=require("bcryptjs")
const logger=require("../utils/logger")
const jwt=require("jsonwebtoken")
const {config}=require("dotenv");
config()


async function create_user(req,res){
  try {
  const {name, email,password}=req.body;
   const salt= await genSalt(5);
  const h= await hash(password,salt);
  const validUser=type_user.parse({name,email,password:h})
    const user=await userSchema.create({
        name:validUser.name,
        email:validUser.email,
        password:validUser.password
    });
    res.status(201).json({
  success: true,
  user: {
    id: user.id,
    name: user.name,
    email: user.email
  }
});
logger.info("welcom to concours ")
   } catch (error) {
    res.status(500)
    res.send({message:error.message});
    logger.debug(error)
  }
 
  
}



async function login(req,res){
   
  try {
    // extraction , and storage of  user info
    const {email,password}=req.body;
    logger.info(JSON.stringify(req.body))
    const validUser=login_user.parse({email,password})
        const user=await userSchema.findOne({
        where:{email:validUser.email}
        });

        if(!user){
            logger.warn("there is not such user in the database");
            return res.status(401).json({success:false,message:"there is no such user in the database"})
        }

        is_match=await compare(validUser.password,user.password)
        if(is_match ){
          
           const token =jwt.sign({
                user: {
               id: user.id,
            }
            },process.env.JWT_SECRETE,{expiresIn:"1d"})

            res.cookie('token', token, {
            httpOnly: true,   
            secure: false,      
            sameSite: 'lax',   
            maxAge: 24 * 60 * 60 * 1000 
        });

        return res.status(201).json({
        success: true,
        user: {
            id: user.id,
            name: user.name,
            email: user.email
        }
        
        });
    }
    return res.status(404).json({
        success:false,
        message:"wrong email or password"
    })
} catch (error) {
    res.status(500)
    res.send({message:error.message});
    logger.debug(error)
  }
 
  
}


function logout(req, res) {
    try {
          res.clearCookie("token");
  logger.info("User session cleared from browser cookie storage");
  return res.status(200).json({ success: true, message: "Logged out completely" });
    } catch (error) {
        logger.info(error.message)
    }

}
module.exports={
    create_user,login,logout
}