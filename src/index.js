import dotenv from 'dotenv'
import ConnectDB from "./db/index.js";
import { app } from './app.js';

dotenv.config()
ConnectDB()
.then(() => {
    app.listen(process.env.PORT || 8000 , () =>{
        console.log(`Server is running on Port :${process.env.PORT || 8000}`);
    })
})
.catch((error) => {
    console.log(`MonogoDB Connection Failed !!! ${error}`);
}) 