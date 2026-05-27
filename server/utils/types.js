const zod=require("zod");

 const type_user=zod.object({
         name:zod.string(),
         email:zod.string(),
       password:zod.string(),

    });
    const login_user=type_user.omit({name:true})
module.exports={type_user,login_user}