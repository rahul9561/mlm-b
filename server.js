const express = require('express');
require('dotenv').config()
const bodyParser = require('body-parser');
const cors = require('cors');
const app = express();
const mongoose = require('mongoose')
const { initializeRootNode } = require("./services/initService");

const port = 3000;
const mongoURI = process.env.MONGO_URI;
// Connect to MongoDB
mongoose.connect(mongoURI).then(async () => {
    console.log('Connected to MongoDB');
    await initializeRootNode();
}).catch((error) => {
    console.error('MongoDB connection error:', error);
});

app.use(cors());
app.use(
    cors({
        origin: "*", 
        methods: ["GET", "POST", "PUT","PATCH", "DELETE", "OPTIONS"], 
        allowedHeaders: ["Content-Type", "Authorization"], 
    })
);
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.get('/', (req, res) => {
  res.send('Hello World!');
});

const appRoutes = require('./routes/index')
appRoutes(app)


const globalErrorHandler = require('./middleware/globalErrorHandler');
app.use(globalErrorHandler);

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  // Optionally, you can log the error to a file or monitoring service here
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Optionally, you can log the error to a file or monitoring service here
});
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});