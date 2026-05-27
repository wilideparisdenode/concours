const { DataTypes } = require("sequelize");
const {sequelize} = require("../utils/db"); // Your database connection configuration file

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




const ChatMessage = sequelize.define("ChatMessage", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  sessionId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: "chat_sessions",
      key: "id"
    },
    onDelete: "CASCADE" // If a student deletes a session, wipe all its messages automatically!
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

module.exports = {ChatSession,ChatMessage};