import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import User from "../src/models/user.model.js";
import Todo from "../src/models/todo.model.js";
import { createWelcomeTodo } from "../src/services/todo.service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

async function seed() {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.DB_URI;
    if (!mongoUri) {
      throw new Error("Neither MONGO_URI nor DB_URI is set in .env");
    }

    await mongoose.connect(mongoUri);

    const [users, existingUserIds] = await Promise.all([
      User.find({}, "_id").lean(),
      Todo.distinct("userId"),
    ]);

    const hasTodoSet = new Set(existingUserIds.map((id) => String(id)));
    const targets = users.filter((u) => !hasTodoSet.has(String(u._id)));

    let created = 0;
    for (const user of targets) {
      await createWelcomeTodo(user._id);
      created++;
    }

    console.log(`Seed complete! Created default todo for ${created} user(s) (skipped ${users.length - created} with existing todos).`);
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error);
    process.exit(1);
  }
}

seed();
