import sys
import json
import os

def mock_transcribe_audio(audio_path):
    """
    Mock transcription for testing - returns a placeholder transcription
    """
    try:
        # Check if file exists and has content
        if not os.path.exists(audio_path):
            return None, f"Audio file not found: {audio_path}"
        
        file_size = os.path.getsize(audio_path)
        if file_size == 0:
            return None, "Audio file is empty"
        
        # Return a mock transcription for testing
        mock_text = f"This is a mock transcription for audio file {os.path.basename(audio_path)}. The file size is {file_size} bytes. In a real implementation, this would contain the actual transcribed speech from the audio file."
        
        return mock_text, None
        
    except Exception as e:
        return None, f"Error processing audio: {str(e)}"

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            print(json.dumps({"success": False, "error": "Usage: python transcribe_audio.py <audio_file_path>"}))
            sys.exit(1)
        
        audio_file = sys.argv[1]
        
        transcription, error = mock_transcribe_audio(audio_file)
        
        if transcription:
            print(json.dumps({"success": True, "transcription": transcription}))
        else:
            print(json.dumps({"success": False, "error": error or "Unknown error"}))
    
    except Exception as e:
        print(json.dumps({"success": False, "error": f"Script error: {str(e)}"}))