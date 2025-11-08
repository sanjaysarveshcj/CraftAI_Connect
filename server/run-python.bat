@echo off
REM === Activate the correct Conda environment and run the Python script ===
cd /d "E:\arstian-digital\project\backend"

REM Activate Conda base first
call C:\Users\Selin\anaconda3\Scripts\activate.bat

REM Activate your artisan environment
call conda activate artisan

REM Run the Python script with all arguments (don't quote individually)
python %*
