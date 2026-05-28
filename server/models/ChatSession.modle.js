const { DataTypes } = require("sequelize");
const { sequelize } = require("../utils/db"); 
const logger = require("../utils/logger");

// 1. Define the ChatSession Model
const ChatSession = sequelize.define("ChatSession", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  studentId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: "Links this conversation session to a specific logged-in student profile"
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: "New Study Session",
    validate: {
      notEmpty: true,
    }
  }
}, {
  timestamps: true, 
  tableName: "chat_sessions"
});

module.exports =ChatSession