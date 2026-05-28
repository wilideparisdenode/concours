const { DataTypes } = require("sequelize");
const { sequelize } = require("../utils/db"); 


// 2. Define the ChatMessage Model (Cleaned up foreign key properties)
const ChatMessage = sequelize.define("ChatMessage", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  sessionId: {
    type: DataTypes.UUID,
    allowNull: false, // Keeps the constraint tight
  },
  sender: {
    type: DataTypes.ENUM("human", "ai"),
    allowNull: false,
    validate: {
      isIn: [["human", "ai"]]
    }
  },
  messageText: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: true
    }
  },
  latexData: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: "Stores raw math output strings from SymPy for fast frontend presentation caching"
  }
}, {
  timestamps: true,
  tableName: "chat_messages"
});



module.exports =  ChatMessage 