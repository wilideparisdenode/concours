const sequelize=require("../utils/db");
const {DataTypes}=require("sequelize")
const userSchema=new sequelize.define("users",{
    id:{
        type:DataTypes.UUID,
        allowNull:false,
        primaryKey:true
    },
    name:{
        type:DataTypes.STRING,
        allowNull:false
    },
    password:{
        type:DataTypes.STRING,
        allowNull:false
    },
     email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true }
  },
 
  google_id: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true
  },
  profile_picture: {
    type: DataTypes.STRING,
    allowNull: true
  },
  is_verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  timestamps: true,
  createdAt: 'created_at', 
  updatedAt: 'updated_at'
}
)
module.exports={userSchema}