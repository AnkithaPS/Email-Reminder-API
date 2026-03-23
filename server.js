const express = require("express");
const nodemailer = require("nodemailer");
const mongoose = require("mongoose");
const path = require("path");
const cron = require("node-cron");
const expressLayout = require("express-ejs-layouts");
const Reminder = require("./models/reminderSchema");
require("dotenv").config();
const app = express();

//middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
//configure ejs
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayout);
app.set("layout", "layout");

//Connect DB
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("Connected to mongodb"))
  .catch((error) => console.log(`Error connecting mongodb:${error.message}`));

//create transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});
//Route
//Home page
app.get("/", async (req, res) => {
  res.render("index", { title: "Email Reminder", currentPage: "home" });
});

//About page
app.get("/about", async (req, res) => {
  res.render("about", {
    title: "About Email Reminder App",
    currentPage: "about",
  });
});

//schedule page
app.get("/schedule", async (req, res) => {
  res.render("schedule", {
    title: "Schedule Reminder",
    currentPage: "schedule",
  });
});

//Schedule reminder
app.post("/schedule", async (req, res) => {
  try {
    const { email, message, datetime } = req.body;
    const reminder = new Reminder({
      email,
      message,
      scheduledTime: new Date(datetime),
    });
    await reminder.save();
    res.redirect("/schedule?success=true");
  } catch (error) {
    console.log(error);
    res.redirect("/schedule?error=true");
  }
});

//fetch all reminder
app.get("/reminders", async (req, res) => {
  try {
    const reminders = await Reminder.find().sort({ scheduledTime: 1 });
    res.render("reminders", {
      title: "",
      currentPage: "reminders",
      reminders,
    });
  } catch (error) {
    console.log(error);
  }
});

//cron to check and send reminders
cron.schedule("* * * * *", async () => {
  try {
    const now = new Date();
    const reminder = await Reminder.find({
      scheduledTime: { $lte: now },
      sent: false,
    });
    for (let rem of reminder) {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: rem.email,
        text: rem.message,
        subject: "Reminder Email",
      });
      rem.sent = true;
      await rem.save();
    }
  } catch (error) {
    console.log("Error:", error);
  }
});
//Start the server
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
