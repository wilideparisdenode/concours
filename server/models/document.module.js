const {sequelize} = require("../utils/db");
const { DataTypes } = require('sequelize');
 const docs=sequelize.define("documents",{
id:{
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
},
category_id:{
   type:DataTypes.UUID,
   allowNull:false,
},
public_id:{
type:DataTypes.STRING,
allowNull:false,
}
,
fileName: {
     type:DataTypes.STRING,
   allowNull:false,
   field: 'fileName' 
},

filePath: { type:DataTypes.STRING,
   allowNull:false,
   field: 'filePath' 
},

d_status:{
    type: DataTypes.ENUM(
      'uploaded',   
      'processing', 
      'indexed',    
      'failed'     
    ),
   allowNull:false,
   defaultValue:'uploaded'
}
}, {
  timestamps: true,
  createdAt: 'createdat', 
  updatedAt: 'updatedat',
  underscored: true 
})
module.exports = docs;



