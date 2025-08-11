# GSU Syllabi Analysis

This document describes the analysis functionality for the GSU Syllabi Repository.

## Overview

The analysis feature generates a comprehensive HTML page that shows breakdowns of syllabi that have not been uploaded yet, organized by all available metadata categories.

## Features

### 📊 **Summary Statistics**
- **Total Syllabi**: Complete count of all syllabi in the system
- **Uploaded**: Number of syllabi with PDF files
- **Missing**: Number of syllabi without PDF files
- **Upload Rate**: Percentage of syllabi that have been uploaded

### 🎯 **Category Breakdowns**
The analysis organizes missing syllabi by the following categories:

1. **By Term** - Missing syllabi grouped by academic term
2. **By Department** - Missing syllabi grouped by academic department
3. **By College** - Missing syllabi grouped by college/school
4. **By Campus** - Missing syllabi grouped by campus location
5. **By Subject** - Missing syllabi grouped by subject code
6. **By Instructor** - Missing syllabi grouped by instructor

### 📈 **Visual Design**
- **Modern UI**: Clean, professional design using GSU brand colors
- **Responsive Layout**: Works on desktop, tablet, and mobile devices
- **Interactive Cards**: Hover effects and smooth transitions
- **Category Counts**: Each category shows the number of missing syllabi
- **Course Details**: Shows course title, subject code, course number, CRN, and instructor

## Usage

### Generating the Analysis

```bash
# Generate analysis page
python analysis_generator.py

# Or with custom source/output directories
python analysis_generator.py --source source --output dist
```

### Accessing the Analysis

1. **Direct Access**: Open `dist/analysis.html` in your browser
2. **From Main Site**: Click "View Missing Syllabi Analysis" link in the header of the main site

## File Structure

```
dist/
├── analysis.html              # Main analysis page
├── assets/
│   ├── analysis-styles.css    # Analysis-specific styles
│   ├── styles.css             # Main site styles
│   ├── script.js              # Main site JavaScript
│   └── logo.png               # GSU logo
└── index.html                 # Main syllabi site
```

## Analysis Data

### Sample Output

The analysis page shows:

- **Summary Stats**: High-level overview of upload status
- **Category Cards**: Each card shows:
  - Category name (e.g., "Computer Science")
  - Missing count (e.g., "45")
  - List of missing courses (up to 10, with "and X more" if needed)
  - Course details including title, subject code, course number, CRN, and instructor

### Data Categories

1. **Terms**: Academic terms (e.g., "Fall Semester 2025")
2. **Departments**: Academic departments (e.g., "Computer Science")
3. **Colleges**: Colleges and schools (e.g., "Robinson College of Business")
4. **Campuses**: Campus locations (e.g., "Atlanta Campus")
5. **Subjects**: Subject codes (e.g., "CSC", "MATH")
6. **Instructors**: Instructor names (e.g., "Smith, John")

## Technical Details

### Script: `analysis_generator.py`

- **Input**: JSON files from the `source` directory
- **Output**: HTML analysis page in the `dist` directory
- **Processing**: Analyzes all syllabi to identify missing PDFs
- **Grouping**: Organizes missing syllabi by metadata categories
- **Styling**: Generates custom CSS for the analysis page

### Key Functions

- `load_syllabi_data()`: Loads and processes all syllabi data
- `generate_analysis_data()`: Creates analysis data structures
- `generate_css()`: Generates analysis-specific styles
- `generate_analysis_html()`: Creates the HTML analysis page

## Benefits

### For Administrators
- **Identify Gaps**: Quickly see which departments/colleges need attention
- **Track Progress**: Monitor upload rates and progress over time
- **Resource Planning**: Allocate resources based on missing syllabi counts
- **Compliance**: Ensure all required syllabi are uploaded

### For Departments
- **Department Overview**: See missing syllabi for specific departments
- **Instructor Tracking**: Identify which instructors need to upload syllabi
- **Term Planning**: Plan for upcoming terms based on missing data

### For Users
- **Transparency**: Clear visibility into what syllabi are available
- **Navigation**: Easy access to analysis from the main site
- **Search**: Find specific courses or instructors that need syllabi

## Integration

The analysis page is fully integrated with the main syllabi site:

- **Shared Assets**: Uses the same logo and styling approach
- **Navigation**: Direct link from the main site header
- **Consistent Design**: Matches the main site's visual design
- **Responsive**: Works on all devices like the main site

## Future Enhancements

Potential improvements for the analysis feature:

1. **Export Functionality**: Download analysis data as CSV/Excel
2. **Interactive Charts**: Add charts and graphs for visual analysis
3. **Historical Tracking**: Track changes over time
4. **Email Reports**: Automated email reports for administrators
5. **Filtering**: Filter analysis by date ranges or other criteria
6. **Drill-down**: Click on categories to see detailed breakdowns

## Support

For questions or issues with the analysis feature:

1. Check the generated analysis page for data accuracy
2. Verify that all JSON files are properly formatted
3. Ensure the source directory structure is correct
4. Review the console output for any error messages

The analysis feature provides valuable insights into the syllabi upload status and helps ensure all required course materials are available to students.
