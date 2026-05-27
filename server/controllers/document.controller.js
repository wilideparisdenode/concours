const document=require("../models/document.module");
const logger=require("../utils/logger")
const { uploadToCloud, deleteFromCloud}=require("../utils/cloudfare.engine");
const docC_Schmema = require("../models/DocCategory.model");
const path=require("path")
const fs=require("fs")
async function upload_doc(req,res) {  
     
      let uploadedCloudAsset=null;
      console.log(req.file);
      console.log("this is the end of the first print")
    if(!req.file) { return res.status(404).json({success:true,message:"no document has been sent"});}
   
    const  localFilePath= req.file.path;
    try {
           const {category_id,fileName}=req.body;
           console.log("the second print is supposed to come after this print ")
           logger.info(JSON.stringify(req.body))
         uploadedCloudAsset=await uploadToCloud(localFilePath,"concour_documents");
      if(uploadedCloudAsset){
        const newDocument = await document.create({
      fileName:req.file.originalname,
      filePath: uploadedCloudAsset.url,      
      public_id: uploadedCloudAsset.public_id,
      category_id: category_id || null,
      });
   return res.status(201).json({
      success: true,
      message: "Document processed and stored cleanly.",
      data: newDocument
    });
      }
      res.status(405); 
      fs.unlink(localFilePath,()=>{
        console.log("the file was succefully deleted!!!")
      })
     return res.send({success:true,message:"something i don't know wen't wrong"})
  

  } catch (error) {
    logger.error("Document Pipeline Failure "+error.message);

   
    if (uploadedCloudAsset && uploadedCloudAsset.public_id) {
      logger.info(`Rolling back orphaned asset: ${uploadedCloudAsset.public_id}`);
      await deleteFromCloud(uploadedCloudAsset.public_id).catch((err) => 
        logger.error("Failed to clean up orphaned Cloudinary asset"+err.message)
      );
    }

  }
}

async function get_single_doc(req,res) {
   
        
    const {id}=req.params;
    try {
        const file=await document.findByPk(id);
        if(!file) res.status(404).json({success:false,message:"No such document was found "})

            return res.send({success:true,file});
    } catch (error) {
        logger.error(error.message)
        res.send
    }
}

async function getAll_doc(req,res) {
    try {
          const file=await document.findAll();
        if(!file) return res.status(500).send({success:false,message:"i could not retrieve all the files"});
        return res.send({success:true,file});
    } catch (error) {
        logger.error(error.message)
    }
}


async function get_doc_by_category(req,res) {
    const {category}=req.query;
    try {
        const cat=await  docC_Schmema.findOne({where:{id:category}})
        if(cat){
          const file=await document.findAll({where:{category_id:cat.id}
          }
          );
     if(file)  return res.send({success:true,file});}
     return res.status(404).json({success:false,message:"no such category was found"}) 
    } catch (error) {
        logger.error(error.message)
              res.status(500).json({success:false,message:error.message}) 

    }
}
async function delete_doc(req,res) {
    const {id}=req.params;
    try {
        const doc=await document.findByPk(id);
        if(doc){
            const p_id=doc.public_id;
              await document.destroy({where :{id:id}})
           const del_cloud=   await  deleteFromCloud(p_id)
           if(del_cloud) return res.status(200).json({message:"the document was delted succesfully",success:true});

        }
        
       return res.status(404).json("no such document was found");
       
    } catch (error) {
        logger.error(error.message);
    }
}

async function create_doc_category(req,res) {
    const {name,level}=req.body
    try {
        const new_category=await docC_Schmema.create({name:name,level:level});
        if(!new_category) return res.status(500).json({success:false,message:"something went wrong when creating the category"});

        return res.send({success:true,new_category})
    } catch (error) {
        logger.error(error.messag);
        res.status(500).json(error)
    }

}

async function del_doc_category(req,res) {
    const {id}=req.params;

    try {
        del=await docC_Schmema.destroy({where:{id:id}});
        if(!del)return res.status(500).json({success:false,message:"something went wrong when trying to delete the doc"});
        return res.send({success:true,message:"why did you delte me ?"})
    } catch (error) {
        logger.error(error.message);
        res.status(500).json({message:error.message})
    }
}

// async function get_single_doc_category(req,res) {
//     try {
        
//     } catch (error) {
        
//     }
// }

async function get_all_doc_category(req,res) {
    
    try {
        const categoriesres=await docC_Schmema.findAll()
        if(!categoriesres)return res.status(500).send({success:false,message:"for some reason i was not able to get any document"})

            return res.status(200).send({success:true,categoriesres});
    } catch (error) {
        logger.error(error.message);
    }
}

module.exports={
    create_doc_category
    ,upload_doc,
    get_all_doc_category
    , get_doc_by_category,
    get_single_doc,
    getAll_doc,
    // get_single_doc_category,
    delete_doc,del_doc_category
}