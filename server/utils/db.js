const { Sequelize } = require('sequelize');
const path = require('path');
const {ChatSession,ChatMessage}=require("../models/Chats.model")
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

      ChatMessage.hasMany(ChatSession,{
  foreignKey: ' sessionId',
      onDelete: 'SET NULL' 
      })
      ChatSession.belongsTo(ChatMessage,{
          foreignKey: ' sessionId'
      })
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