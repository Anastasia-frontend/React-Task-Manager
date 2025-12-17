require('dotenv').config();
const express = require('express');
const cors = require('cors');           
const app = express();
const { stages, tasks } = require('./routes/index.cjs');
const initializeStorage = require('./db/storage.cjs');
const notFound = require('./middleware/not-found.cjs');
const errorHandler = require('./middleware/error-handler.cjs');


app.use(express.static('./public'));
app.use(express.json());
app.use(cors());                      


app.use('/api/v1/tasks', tasks);
app.use('/api/v1/stages', stages);


app.use(notFound);
app.use(errorHandler);


const port = process.env.PORT || 3000;

const start = async () => {
  try {
    await initializeStorage();
    app.listen(port, () =>
      console.log(`Server is listening on port ${port}...`)
    );
  } catch (error) {
    console.log(error);
  }
};

start();

