#!/bin/bash

# Script to manage the syllabi site builder scheduled job

JOB_NAME="com.syllabi.sitebuilder"
PLIST_FILE="com.syllabi.sitebuilder.plist"
LAUNCH_AGENTS_DIR="$HOME/Library/LaunchAgents"
PLIST_PATH="$LAUNCH_AGENTS_DIR/$PLIST_FILE"

case "$1" in
    install)
        echo "Installing syllabi site builder scheduled job..."
        
        # Create LaunchAgents directory if it doesn't exist
        mkdir -p "$LAUNCH_AGENTS_DIR"
        
        # Copy plist file to LaunchAgents directory
        cp "$PLIST_FILE" "$PLIST_PATH"
        
        # Load the job
        launchctl load "$PLIST_PATH"
        
        echo "Job installed and loaded successfully!"
        echo "The job will run every 20 minutes starting from now."
        ;;
        
    uninstall)
        echo "Uninstalling syllabi site builder scheduled job..."
        
        # Unload the job if it's running
        launchctl unload "$PLIST_PATH" 2>/dev/null || true
        
        # Remove the plist file
        rm -f "$PLIST_PATH"
        
        echo "Job uninstalled successfully!"
        ;;
        
    status)
        echo "Checking status of syllabi site builder scheduled job..."
        
        if [ -f "$PLIST_PATH" ]; then
            echo "✓ Job plist file exists at: $PLIST_PATH"
            
            # Check if job is loaded
            if launchctl list | grep -q "$JOB_NAME"; then
                echo "✓ Job is loaded and running"
            else
                echo "✗ Job is not loaded"
            fi
        else
            echo "✗ Job plist file not found at: $PLIST_PATH"
        fi
        
        # Show next run time (approximate)
        echo ""
        echo "Job runs every 20 minutes (1200 seconds)"
        ;;
        
    logs)
        echo "Recent job logs:"
        echo ""
        echo "=== Standard Output ==="
        if [ -f "syllabi-job.log" ]; then
            tail -20 syllabi-job.log
        else
            echo "No log file found yet"
        fi
        
        echo ""
        echo "=== Error Log ==="
        if [ -f "syllabi-job-error.log" ]; then
            tail -20 syllabi-job-error.log
        else
            echo "No error log file found yet"
        fi
        ;;
        
    *)
        echo "Usage: $0 {install|uninstall|status|logs}"
        echo ""
        echo "Commands:"
        echo "  install   - Install and start the scheduled job"
        echo "  uninstall - Stop and remove the scheduled job"
        echo "  status    - Check the status of the job"
        echo "  logs      - Show recent job logs"
        echo ""
        echo "The job will run every 20 minutes and execute these commands:"
        echo "1. aws s3 sync s3://shared-data-qa/cetl/ source/ --delete"
        echo "2. python static_site_generator.py"
        echo "3. python analysis_generator.py --output dist"
        echo "4. aws s3 sync dist/ s3://gsu-splash-dev/syllabi/ --delete"
        ;;
esac
