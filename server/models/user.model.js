const { sequelize } = require("../utils/db");
const { DataTypes } = require("sequelize");

const userSchema = sequelize.define("User", { // 1. Changed to singular 'User' and removed the 'new' keyword
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4, // 2. Added auto-generating UUIDV4 default value
    allowNull: false,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { 
      isEmail: true 
    }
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
});

// Exporting as an object matches exactly how you require() it in your controllers
module.exports = { userSchema };