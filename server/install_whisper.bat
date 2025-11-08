@echo off
echo Installing OpenAI Whisper...
pip install openai-whisper
echo.
echo Testing installation...
python -c "import whisper; print('Whisper installed successfully')"
pause