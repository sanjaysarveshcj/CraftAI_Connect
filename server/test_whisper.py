#!/usr/bin/env python3
import sys
import json

def test_whisper():
    try:
        import whisper
        print(json.dumps({"success": True, "message": "Whisper is installed and working"}))
        return True
    except ImportError as e:
        print(json.dumps({"success": False, "error": f"Whisper not installed: {str(e)}"}))
        return False
    except Exception as e:
        print(json.dumps({"success": False, "error": f"Error testing whisper: {str(e)}"}))
        return False

if __name__ == "__main__":
    test_whisper()