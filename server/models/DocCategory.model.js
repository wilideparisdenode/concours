const {sequelize}=require("../utils/db");
const {DataTypes}=require("sequelize");
const docC_Schmema=sequelize.define("doc_category",{
     id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,// this helps to auto generate the id
    allowNull: false,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
 level:{
       type: DataTypes.STRING,
    allowNull: false
 }
});

module.exports=docC_Schmema