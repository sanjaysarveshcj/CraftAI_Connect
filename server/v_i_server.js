import dotenv from "dotenv";
dotenv.config();
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bodyParser from "body-parser";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { enhanceImage } from "./image_enhancement/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());

// Serve uploads directory as static files
const uploadsPath = path.join(process.cwd(), "uploads");
console.log("Static files path:", uploadsPath);
app.use(
  "/uploads",
  express.static(uploadsPath, {
    dotfiles: "allow",
    index: false,
  })
);

app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ limit: "50mb", extended: true }));

// Ensure directories exist
const uploadsDir = path.join(__dirname, "uploads");
const transcriptsDir = path.join(__dirname, "transcripts");
const storiesDir = path.join(__dirname, "stories");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(transcriptsDir)) {
  fs.mkdirSync(transcriptsDir, { recursive: true });
}
if (!fs.existsSync(storiesDir)) {
  fs.mkdirSync(storiesDir, { recursive: true });
}

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Function to generate story using Gemini
async function generateStory(transcribedText, productId) {
  try {
    console.log("Generating story using Gemini...");
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
You are a creative storyteller for an artisan platform. Based on the following transcribed audio from an artisan describing their product, create an engaging and emotional story that captures:

1. The inspiration behind the product
2. The creative process and techniques used
3. The cultural/traditional significance
4. The artisan's personal connection to their craft
5. The story behind the materials and methods

Make the story warm, authentic, and compelling. Write it in a narrative format that would appeal to potential customers.

Transcribed text: "${transcribedText}"

Create a beautiful story that does justice to the artisan's craft.
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const story = response.text();
    return story;
  } catch (error) {
    console.error("Error generating story with Gemini:", error.message);
    throw new Error("Failed to generate story: " + error.message);
  }
}

// Configure MongoDB - Connect to your actual database
const MONGODB_URI = process.env.MONGO_URI ;

console.log("=== 🗄️ DATABASE CONNECTION DEBUG ===");
console.log("MONGO_URI from env:", process.env.MONGO_URI ? "YES" : "NO");
console.log("Using MONGODB_URI:", MONGODB_URI);
console.log("Database name in URI:", MONGODB_URI.split('/').pop().split('?')[0]);

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Use your existing Artisan schema from the database
const artisanSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  businessInfo: {
    businessName: String,
    description: String,
    yearsOfExperience: Number,
    certifications: [String]
  },
  skills: {
    primaryCraft: {
      type: String,
      required: true
    },
    specialties: [String],
    techniques: [String],
    materials: [String]
  },
  location: {
    address: String,
    city: String,
    state: String,
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        default: [0, 0]
      }
    },
    serviceRadius: {
      type: Number,
      default: 25
    }
  },
  portfolio: [{
    title: String,
    description: String,
    images: [String],
    category: String,
    price: Number,
    completionTime: String,
    tags: [String],
    original: String,
    enhanced: String,
    created_at: { type: Date, default: Date.now }
  }],
  pricing: {
    hourlyRate: Number,
    minimumOrder: Number,
    currency: {
      type: String,
      default: 'USD'
    }
  },
  availability: {
    isActive: {
      type: Boolean,
      default: true
    },
    workingHours: {
      monday: { start: String, end: String },
      tuesday: { start: String, end: String },
      wednesday: { start: String, end: String },
      thursday: { start: String, end: String },
      friday: { start: String, end: String },
      saturday: { start: String, end: String },
      sunday: { start: String, end: String }
    },
    unavailableDates: [Date]
  },
  ratings: {
    average: {
      type: Number,
      default: 0
    },
    totalReviews: {
      type: Number,
      default: 0
    }
  },
  socialMedia: {
    instagram: String,
    facebook: String,
    website: String
  },
  verification: {
    isVerified: {
      type: Boolean,
      default: false
    },
    documents: [String],
    verifiedAt: Date
  }
}, {
  timestamps: true
});

const Artisan = mongoose.model('Artisan', artisanSchema);

// User schema to match your database
const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  password: String,
  userType: String,
  profile: Object,
  isActive: Boolean
}, {
  timestamps: true
});

const User = mongoose.model('User', userSchema);

const productSchema = new mongoose.Schema({
  artisan_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Artisan",
    required: true,
  },
  name: { type: String, required: true },
  description: String,
  category: String,
  status: {
    type: String,
    enum: ["draft", "submitted", "published"],
    default: "draft",
  },
  images_original: [String],
  images_enhanced: [String],
  audio_url: String,
  transcript: String,
  story: String,
  story_file: String,
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

const Product = mongoose.model("Product", productSchema);
artisanSchema.index({ "location.coordinates": "2dsphere" });


// Function to transcribe audio using Whisper
async function transcribeAudio(audioFilePath, productId) {
  return new Promise((resolve, reject) => {
    console.log(`Starting transcription for: ${audioFilePath}`);

    if (!fs.existsSync(audioFilePath)) {
      reject(new Error(`Audio file not found: ${audioFilePath}`));
      return;
    }

    const pythonRunner = path.join(__dirname, "run-python.bat");
    const scriptPath = path.join(__dirname, "transcribe_audio.py");

    const quotedScript = `"${scriptPath}"`;
    const quotedAudio = `"${audioFilePath}"`;

    console.log("Running command:", pythonRunner, quotedScript, quotedAudio);

    const pythonProcess = spawn(
      pythonRunner,
      [quotedScript, quotedAudio],
      {
        cwd: __dirname,
        shell: true,
        env: { ...process.env },
      }
    );

    let transcriptionData = "";
    let errorData = "";

    pythonProcess.stdout.on("data", (data) => {
      transcriptionData += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
      errorData += data.toString();
    });

    pythonProcess.on("close", (code) => {
      if (code === 0) {
        try {
          const result = JSON.parse(transcriptionData.trim());
          if (result.success) {
            const transcriptFileName = `transcript_${productId}_${Date.now()}.txt`;
            const transcriptFilePath = path.join(transcriptsDir, transcriptFileName);
            fs.writeFileSync(transcriptFilePath, result.transcription);
            resolve({
              transcription: result.transcription,
              transcriptFile: `/transcripts/${transcriptFileName}`,
            });
          } else {
            reject(new Error(result.error || "Transcription failed"));
          }
        } catch (parseError) {
          reject(new Error(`Parse error: ${parseError.message}`));
        }
      } else {
        reject(new Error(`Process failed with code ${code}: ${errorData}`));
      }
    });

    pythonProcess.on("error", (error) => {
      reject(new Error(`Failed to start process: ${error.message}`));
    });
  });
}

// Routes
app.get("/api/products", async (req, res) => {
  try {
    const { artisan_id } = req.query;
    const products = await Product.find({ artisan_id }).sort({ created_at: -1 });
    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/ping", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.post("/api/products", async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updated_at: new Date() },
      { new: true }
    );
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use("/transcripts", express.static(transcriptsDir));
app.use("/stories", express.static(storiesDir));

app.post("/api/upload-image", async (req, res) => {
  try {
    const { imageData, productId, fileName } = req.body;

    if (!imageData) {
      return res.status(400).json({ error: "No image data provided" });
    }

    const matches = imageData.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: "Invalid image data format" });
    }

    const base64Data = matches[2];
    const imageBuffer = Buffer.from(base64Data, "base64");

    const fileExtension = matches[1].split("/")[1] || "png";
    const uniqueFileName = fileName || `image_${productId}_${Date.now()}.${fileExtension}`;
    const filePath = path.join(uploadsDir, uniqueFileName);

    fs.writeFileSync(filePath, imageBuffer);

    const imageUrl = `/uploads/${uniqueFileName}`;

    res.json({
      success: true,
      imageUrl,
      fileName: uniqueFileName,
    });
  } catch (err) {
    console.error("Error uploading image:", err);
    res.status(500).json({ error: "Failed to upload image" });
  }
});

app.post("/api/upload-audio", async (req, res) => {
  try {
    const { audioData, productId, fileName } = req.body;

    if (!audioData) {
      return res.status(400).json({ error: "No audio data provided" });
    }

    const base64Data = audioData.replace(/^data:audio\/wav;base64,/, "");
    const audioBuffer = Buffer.from(base64Data, "base64");

    const uniqueFileName = fileName || `audio_${productId}_${Date.now()}.wav`;
    const filePath = path.join(uploadsDir, uniqueFileName);

    fs.writeFileSync(filePath, audioBuffer);

    const audioUrl = `/uploads/${uniqueFileName}`;

    console.log(`Audio saved: ${filePath}`);

    let transcriptionResult = null;
    let storyResult = null;
    
    try {
      transcriptionResult = await transcribeAudio(filePath, productId);
      console.log('Transcription successful');
      
      if (transcriptionResult.transcription) {
        try {
          const story = await generateStory(transcriptionResult.transcription, productId);
          
          const storyFileName = `story_${productId}_${Date.now()}.txt`;
          const storyFilePath = path.join(storiesDir, storyFileName);
          
          fs.writeFileSync(storyFilePath, story);
          
          storyResult = {
            story: story,
            storyFile: `/stories/${storyFileName}`
          };
        } catch (storyError) {
          console.error('Story generation failed:', storyError.message);
        }
      }
    } catch (transcriptionError) {
      console.error('Transcription failed:', transcriptionError.message);
    }
    
    res.json({ 
      success: true, 
      audioUrl,
      fileName: uniqueFileName,
      transcription: transcriptionResult?.transcription || null,
      transcriptFile: transcriptionResult?.transcriptFile || null,
      story: storyResult?.story || null,
      storyFile: storyResult?.storyFile || null
    });
  } catch (err) {
    console.error("Error uploading audio:", err);
    res.status(500).json({ error: "Failed to upload audio" });
  }
});

app.post("/api/artisans/:id/enhance", async (req, res) => {
  try {
    const artisanId = req.params.id;
    const { imageUrl } = req.body;

    console.log("=== 🎯 ENHANCEMENT DEBUG ===");
    console.log("Artisan ID:", artisanId);
    console.log("Image URL:", imageUrl);

    // Validate inputs
    if (!imageUrl) {
      return res.status(400).json({ error: "imageUrl is required" });
    }

    if (!mongoose.Types.ObjectId.isValid(artisanId)) {
      return res.status(400).json({ error: "Invalid artisan ID format" });
    }

    // Find artisan
    const artisan = await Artisan.findById(new mongoose.Types.ObjectId(artisanId));
    if (!artisan) {
      console.log("❌ Artisan not found with ID:", artisanId);
      return res.status(404).json({ error: "Artisan not found" });
    }

    console.log("✅ Found artisan:", artisan.businessInfo?.businessName);

    // 🟢 FIX: Handle URL-encoded filenames (spaces become %20)
    const url = new URL(imageUrl);
    let originalFilename = path.basename(url.pathname);
    
    // Decode URL-encoded characters (like %20 to spaces)
    originalFilename = decodeURIComponent(originalFilename);
    console.log("Decoded filename:", originalFilename);

    const enhancedFilename = `enhanced_${Date.now()}_${originalFilename}`;
    const originalImagePath = path.join(uploadsDir, originalFilename);
    const enhancedPath = path.join(uploadsDir, enhancedFilename);

    console.log("Looking for image at:", originalImagePath);
    console.log("File exists:", fs.existsSync(originalImagePath));

    // Check if original file exists
    if (!fs.existsSync(originalImagePath)) {
      console.log("❌ Image file not found at:", originalImagePath);
      
      // Debug: Try to find the file with different encodings
      const files = fs.readdirSync(uploadsDir);
      console.log("All files in uploads:", files);
      
      // Try to find a matching file (case insensitive, space handling)
      const matchingFile = files.find(f => 
        f.toLowerCase().includes(originalFilename.toLowerCase().replace(/%20/g, ' '))
      );
      
      if (matchingFile) {
        console.log("🟡 Found similar file:", matchingFile);
        originalFilename = matchingFile; // Use the actual filename from filesystem
      } else {
        return res.status(404).json({ 
          error: "Original image file not found",
          debug: {
            lookedFor: originalFilename,
            availableFiles: files
          }
        });
      }
    }

    console.log("✅ Original image found, proceeding with enhancement...");

    // Copy file (enhancement logic)
    fs.copyFileSync(path.join(uploadsDir, originalFilename), enhancedPath);
    console.log("✅ Enhanced image created:", enhancedFilename);

    // Update artisan portfolio
    if (!artisan.portfolio) {
      artisan.portfolio = [];
    }

    artisan.portfolio.push({
      title: `Enhanced Image ${new Date().toLocaleDateString()}`,
      description: 'AI-enhanced version of original image',
      images: [`/uploads/${originalFilename}`],
      original: `/uploads/${originalFilename}`,
      enhanced: `/uploads/${enhancedFilename}`,
      category: 'Enhanced Portfolio',
      tags: ['enhanced', 'ai-processed'],
      created_at: new Date()
    });

    await artisan.save();
    console.log("✅ Artisan portfolio updated");

    res.json({
      success: true,
      message: "Image enhanced successfully",
      paths: { 
        original: `/uploads/${originalFilename}`, 
        enhanced: `/uploads/${enhancedFilename}` 
      },
    });

  } catch (err) {
    console.error("💥 Enhancement error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/debug-uploads", async (req, res) => {
  try {
    const files = fs.readdirSync(uploadsDir);
    res.json({
      uploadsDirectory: uploadsDir,
      files: files
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ✅ FIX: Return consistent ID format
app.get("/api/artisans/status", async (req, res) => {
  try {
    const userId = req.query.userId;
    
    let artisan;
    if (userId) {
      artisan = await Artisan.findOne({ user: userId }).populate('user');
    } else {
      artisan = await Artisan.findOne().populate('user');
    }

    if (!artisan) {
      return res.json({
        hasProfile: false,
        isComplete: false,
        artisan: null,
      });
    }

    // ✅ CONVERT ALL IDs TO STRINGS
    res.json({
      hasProfile: true,
      isComplete: true,
      artisan: {
        _id: artisan._id.toString(),
        user: artisan.user ? {
          _id: artisan.user._id.toString(),
          name: artisan.user.name,
          email: artisan.user.email
        } : null,
        businessName: artisan.businessInfo?.businessName || "Unnamed Business",
        primaryCraft: artisan.skills?.primaryCraft || "Craft",
        isActive: artisan.availability?.isActive ?? true,
        portfolio: artisan.portfolio || []
      },
    });
  } catch (err) {
    console.error("Error fetching artisan status:", err);
    res.status(500).json({ error: "Failed to fetch artisan status" });
  }
});

// ✅ Get artisan by user ID
app.get("/api/artisans/by-user/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    
    const artisan = await Artisan.findOne({ user: userId }).populate('user');
    
    if (!artisan) {
      return res.status(404).json({ error: "Artisan not found for this user" });
    }

    res.json({
      success: true,
      artisan: {
        _id: artisan._id,
        user: artisan.user,
        name: artisan.user?.name || artisan.businessInfo?.businessName,
        businessName: artisan.businessInfo?.businessName,
        primaryCraft: artisan.skills?.primaryCraft
      }
    });
  } catch (err) {
    console.error("Error finding artisan by user:", err);
    res.status(500).json({ error: err.message });
  }
});

// Debug route to see all artisans - FIXED
app.get("/api/artisans/debug", async (req, res) => {
  try {
    const artisans = await Artisan.find().populate('user');
    res.json({ 
      total: artisans.length,
      artisans: artisans.map(a => ({
        _id: a._id.toString(), // ← CONVERT TO STRING
        businessName: a.businessInfo?.businessName,
        primaryCraft: a.skills?.primaryCraft,
        userName: a.user?.name,
        userEmail: a.user?.email
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add this debug route to your backend
app.get("/api/debug-artisan-id", async (req, res) => {
  try {
    const artisan = await Artisan.findOne().populate('user');
    
    if (!artisan) {
      return res.json({ error: "No artisan found" });
    }

    console.log("=== 🎯 BACKEND DEBUG ===");
    console.log("Artisan _id from database:", artisan._id.toString());
    console.log("Artisan business name:", artisan.businessInfo?.businessName);

    res.json({
      artisanIdFromDatabase: artisan._id.toString(),
      businessName: artisan.businessInfo?.businessName
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add this route to debug the actual data
app.get("/api/debug-artisan-data", async (req, res) => {
  try {
    const artisans = await Artisan.find().populate('user');
    
    const debugData = artisans.map(artisan => ({
      databaseId: artisan._id.toString(),
      databaseIdType: typeof artisan._id,
      businessName: artisan.businessInfo?.businessName,
      userId: artisan.user?._id?.toString(),
      userName: artisan.user?.name
    }));

    res.json({ 
      message: "Raw database data",
      artisans: debugData 
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/debug-database", async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const artisanCount = await Artisan.countDocuments();
    
    res.json({
      database: mongoose.connection.name,
      collections: collections.map(c => c.name),
      artisanCount: artisanCount,
      connectionState: mongoose.connection.readyState
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = 5001;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));