const { pool, initializeDatabase } = require("./database");
const supabase = require("./supabaseClient");

const express = require("express");
const app = express();

const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./openapi.json");

require("dotenv").config();

const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        name: "Task API",
        version: "1.0",
        endpoints: ["/tasks"]    
    });
});  

app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");

        res.json({
            status: "OK",
            db: "ok"
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: "ERROR",
            db: "error"
        });
    }
});

app.get("/tasks", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM tasks ORDER BY id"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

app.get("/tasks/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        const result = await pool.query(
            "SELECT * FROM tasks WHERE id = $1",
            [id]
        );

        const task = result.rows[0];

        if (!task) {
            return res.status(404).json({
                error: `Task ${id} not found`
            });
        }

        return res.json(task);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

// Public Route
app.get("/public/info", (req, res) => {
    res.status(200).json({
        message: "This is a public endpoint",
        project: "TaskAPI-Postgres"
    });
});

//protected Route
app.get("/protected/profile",async (req,res)=>{
    try{
        const authHeader=req.headers.authorization;
        if(!authHeader || !authHeader.startsWith("Bearer ")){
            return res.status(401).json({
                error:"Access denied.Token Required."
            });
        }
        const token=authHeader.split(" ")[1];

        if(!token){
            return res.status(401).json({
                error:"Invalid authorization header"
            });
        }

        const {data,error}=await supabase.auth.getUser(token);

        if(error || !data.user){
            return res.status(401).json({
                error:"Invalid or expired Token"
            });
        }

        res.status(200).json({
            message:"Authentication Successful",
            user:{
                id:data.user.id,
                email:data.user.email,
                created_at:data.user.created_at
            }
        });

    }catch(error){
        console.error("Authentication error:", error.message);
        return res.status(500).json({
            error:"Internal server error"
        });
    }
});

// User Signup
app.post("/auth/signup",async(req,res)=>{
    try{
        const {email,password}=req.body;
        if(!email || !password){
            return res.status(400).json({
                error:"Email and password must be provided"
            });
        }
        const {data,error:err}=await supabase.auth.signUp({email,password});

        if(err){
            return res.status(400).json({
                error:err.message
            });
        }
        return res.status(201).json({
            message: "User registered successfully",
            user: data.user,
            session: data.session
        });

    } catch(err){
        return res.status(500).json({
            error:"Internal Server error"
        });
    }
});

app.post("/auth/login", async(req,res)=>{
    try{
        const {email,password}=req.body;
        
        if(!email || !password){
            res.status(400).json({
                error:"Email and password are required"
            });
        }

        const {data,error}=await supabase.auth.signInWithPassword({email,password});
        if(error){
            return res.status(401).json({
                error:"Invalid login credentials"
            });
        }
        return res.status(200).json({
            message:"Login Successful",
            user:data.user,
            access_token:data.session.access_token,
            refresh_token:data.session.refresh_token
        });

    }catch(err){
        return res.status(500).json({
            error:"Internal Server error"
        });
    }
});

app.post("/tasks", async (req, res) => {
    try {
        const { title } = req.body;

        if (!title || title.trim() === "") {
            return res.status(400).json({
                error: "Title is needed"
            });
        }

        const result = await pool.query(
            `
            INSERT INTO tasks (title, done)
            VALUES ($1, $2)
            RETURNING *
            `,
            [title, false]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

app.put("/tasks/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { title, done } = req.body;

        const existingResult = await pool.query(
            "SELECT * FROM tasks WHERE id = $1",
            [id]
        );

        const existingTask = existingResult.rows[0];

        if (!existingTask) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        if (title === undefined && done === undefined) {
            return res.status(400).json({
                error: "Nothing to update"
            });
        }

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                title.trim() === ""
            ) {
                return res.status(400).json({
                    error: "Task must be non-empty string"
                });
            }
        }

        const newTitle =
            title !== undefined ? title : existingTask.title;

        const newDone =
            done !== undefined ? done : existingTask.done;

        const result = await pool.query(
            `
            UPDATE tasks
            SET title = $1, done = $2
            WHERE id = $3
            RETURNING *
            `,
            [newTitle, newDone, id]
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

app.delete("/tasks/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        const result = await pool.query(
            "DELETE FROM tasks WHERE id = $1",
            [id]
        );

        console.log("Deleting ID:", id);
        console.log("Rows deleted:", result.rowCount);

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        return res.sendStatus(204);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument)
);

async function startServer() {
    try {
        await initializeDatabase();

        app.listen(PORT, () => {
            console.log(
                `Server running on http://localhost:${PORT}`
            );
        });
    } catch (error) {
        console.error("Failed to initialize database:");
        console.error(error);

        process.exit(1);
    }
}

startServer();