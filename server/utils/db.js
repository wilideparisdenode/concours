const { Sequelize } = require('sequelize');
const path = require('path');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  // path.resolve('concours.sqlite') creates the file cleanly in your server root directory
  storage: path.resolve('concours.sqlite'),
  logging: false
});

const connectDB = async () => {
  try {
    await sequelize.authenticate();

    // 1. Load the models inside the initialization boundary
    const doc = require("../models/document.module");
    const docC_Schema = require("../models/DocCategory.model");
    const ChatMessage = require("../models/Chats.model")
const ChatSession=require("../models/ChatSession.modle")
ChatSession.hasMany(ChatMessage, {
  foreignKey: "sessionId",
  as: "messages",
  onDelete: "CASCADE",
  hooks: true 
});

ChatMessage.belongsTo(ChatSession, {
  foreignKey: "sessionId",
  as: "session"
});
    docC_Schema.hasMany(doc, {
      foreignKey: 'category_id',
      onDelete: 'SET NULL' 
    });

    doc.belongsTo(docC_Schema, {
      foreignKey: 'category_id'
    });

    // 3. Sync structural layers cleanly
    await sequelize.sync({ alter: false }); 
    console.log('SQLite connected via Sequelize ORM smoothly!');
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
};

module.exports = { connectDB, sequelize };