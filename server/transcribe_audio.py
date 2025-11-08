import sys
import json
import os
import warnings

# Completely suppress all warnings
warnings.filterwarnings("ignore")

def transcribe_audio(audio_path):
    """
    Transcribe audio file using Whisper base model
    """
    try:
        # Check if whisper is available
        try:
            import whisper
        except ImportError as e:
            return None, f"Whisper not installed: {str(e)}"
        
        # Load the base model
        model = whisper.load_model("base")
        
        # Transcribe the audio
        result = model.transcribe(audio_path)
        
        # Return the transcription text
        return result["text"], None
        
    except Exception as e:
        return None, f"Transcription error: {str(e)}"

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            print(json.dumps({"success": False, "error": "Usage: python transcribe_audio.py <audio_file_path>"}))
            sys.exit(1)
        
        audio_file = sys.argv[1]
        
        if not os.path.exists(audio_file):
            print(json.dumps({"success": False, "error": f"Audio file not found: {audio_file}"}))
            sys.exit(1)
        
        # Check file size
        file_size = os.path.getsize(audio_file)
        if file_size == 0:
            print(json.dumps({"success": False, "error": "Audio file is empty"}))
            sys.exit(1)
        
        transcription, error = transcribe_audio(audio_file)
        
        if transcription:
            # Print ONLY JSON - no other text
            print(json.dumps({"success": True, "transcription": transcription.strip()}))
        else:
            print(json.dumps({"success": False, "error": error or "Unknown transcription error"}))
    
    except Exception as e:
        print(json.dumps({"success": False, "error": f"Script error: {str(e)}"}))