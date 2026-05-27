const {
    create_doc_category
    ,upload_doc,
    get_all_doc_category
    , get_doc_by_category,
    get_single_doc,
    getAll_doc,
    // get_single_doc_category,
    delete_doc,del_doc_category}=require("../controllers/document.controller")
    const {Router}=require("express");
    const documentRouter=Router();
    const multer=require("multer")
    const upload=multer({dest:"uploads/"})
    documentRouter.get("/all_docs",getAll_doc);
    documentRouter.post("/new_cat",create_doc_category);
    documentRouter.post("/new_doc",upload.single("file"),upload_doc);
    documentRouter.get("/get_cat",get_all_doc_category);
    documentRouter.get("/get_docs_by_cat",get_doc_by_category);

        documentRouter.get("/doc/:id",get_single_doc);
    //    documentRouter.get("/cat",get_single_doc_category);
      documentRouter.delete("/del_doc/:id",delete_doc);
          documentRouter.delete("/del_cat/:id",del_doc_category);

          module.exports=documentRouter; 