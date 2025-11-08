import { spawn } from "child_process";
import { join } from "path";
import fs from "fs";
import { promisify } from "util";

const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);
const exists = promisify(fs.exists);

/**
 * Enhance an image using the Python pipeline
 * @param {string} imageBase64 Base64 string of the image to enhance
 * @param {string} productId Product ID to use in file naming
 * @returns {Promise<{no_bg: string, enhanced: string}>} Paths to processed images
 */
export async function enhanceImage(imageBase64, productId) {
  // Create uploads directory if it doesn't exist
  const uploadsDir = join(process.cwd(), "uploads");
  const outputDir = join(uploadsDir, "enhanced", productId);

  if (!(await exists(uploadsDir))) {
    await mkdir(uploadsDir, { recursive: true });
  }
  if (!(await exists(outputDir))) {
    await mkdir(outputDir, { recursive: true });
  }

  // Save base64 to temp file
  const inputPath = join(uploadsDir, `${productId}_original.png`);
  const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
  await writeFile(inputPath, base64Data, "base64");

  // Run Python enhancement script
  return new Promise((resolve, reject) => {
    const pythonScript = join(process.cwd(), "image_enhancement", "enhance.py");
    const pythonRunner = join(process.cwd(), "run-python.bat");
    const pythonProcess = spawn(pythonRunner, [pythonScript, inputPath, outputDir], { shell: true });

    let outputData = "";
    let errorData = "";

    pythonProcess.stdout.on("data", (data) => {
      outputData += data;
    });

    pythonProcess.stderr.on("data", (data) => {
      errorData += data;
    });

    pythonProcess.on("close", (code) => {
      console.log("Raw Python stdout:", outputData);
      console.log("Raw Python stderr:", errorData);
      
      try {
        // Parse the Python script's output to get file paths
        const result = JSON.parse(outputData.trim());
        
        // Check if the result contains an error
        if (result.error) {
          console.error("Python script error:", result.error);
          reject(new Error(`Enhancement failed: ${result.error}`));
          return;
        }
        
        if (code !== 0) {
          console.error("Python process error:", errorData);
          reject(new Error(`Enhancement failed with code ${code}: ${errorData}`));
          return;
        }
        
        resolve(result);
      } catch (err) {
        console.error("Failed to parse Python output:", err);
        console.error("Python output was:", outputData);
        console.error("Python stderr was:", errorData);
        reject(new Error(`Enhancement failed: ${errorData || err.message}`));
      }
    });
  });
}
