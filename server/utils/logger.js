const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');

const { combine, timestamp, json, errors } = winston.format;

// 1. Setup rotation for strictly ERRORS
const errorFileTransport = new DailyRotateFile({
  filename: 'logs/application-error-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  level: 'error', // Captures strictly error level
  zippedArchive: true, 
  maxSize: '20m',      
  maxFiles: '14d'   
});

// 2. Setup rotation for ALL LOGS (info, warn, error)
const combinedFileTransport = new DailyRotateFile({
  filename: 'logs/combined-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  // Notice we don't set level here, so it uses the logger's base level (info)
  zippedArchive: true, 
  maxSize: '20m',      
  maxFiles: '14d'   
});

const logger = winston.createLogger({
  // This means capture everything from 'info' level and above (info, warn, error)
  level: process.env.LOG_LEVEL || 'info', 
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    json()
  ),
  transports: [
    errorFileTransport,    // Saves only errors to disk
    combinedFileTransport, // Saves info, warnings, AND errors to disk
    new winston.transports.Console({
      format: combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ],
  exceptionHandlers: [
    new winston.transports.File({ filename: 'logs/exceptions.log' })
  ],
  rejectionHandlers: [
    new winston.transports.File({ filename: 'logs/rejections.log' })
  ]
});

module.exports = logger;