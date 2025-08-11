#!/usr/bin/env python3
"""
Analysis Generator for Syllabi Documents

This script analyzes syllabus data and generates an HTML page showing
breakdowns of syllabi that have not been uploaded yet, organized by
all available metadata categories.
"""

import os
import json
import shutil
from pathlib import Path
from datetime import datetime
from collections import defaultdict, Counter
import argparse

class SyllabiAnalysisGenerator:
    def __init__(self, source_dir="source", output_dir="dist"):
        self.source_dir = Path(source_dir)
        self.output_dir = Path(output_dir)
        self.syllabi_data = []
        self.missing_syllabi = []
        self.uploaded_syllabi = []
        
    def load_syllabi_data(self):
        """Load all syllabus data from JSON files"""
        print("Loading syllabi data for analysis...")
        
        for year_dir in self.source_dir.iterdir():
            if not year_dir.is_dir():
                continue
                
            year = year_dir.name
            print(f"Processing year: {year}")
            
            for json_file in year_dir.glob("*.json"):
                try:
                    with open(json_file, 'r', encoding='utf-8') as f:
                        course_data = json.load(f)
                    
                    # Extract CRN from filename
                    crn = json_file.stem
                    
                    # Check if corresponding PDF file exists
                    pdf_file = json_file.with_suffix('.pdf')
                    has_pdf = pdf_file.exists()
                    
                    # Format instructor name
                    first_name = course_data.get('instructorFirstName', '').strip()
                    last_name = course_data.get('instructorLastName', '').strip()
                    full_name = f"{last_name}, {first_name}" if last_name and first_name else f"{first_name} {last_name}".strip()
                    
                    syllabi_entry = {
                        'year': year,
                        'crn': crn,
                        'base_filename': crn,
                        'json_file': str(json_file.relative_to(self.source_dir)),
                        'pdf_file': str(pdf_file.relative_to(self.source_dir)) if has_pdf else None,
                        'has_pdf': has_pdf,
                        'instructor': {
                            'id': course_data.get('instructorId', ''),
                            'firstName': first_name,
                            'lastName': last_name,
                            'email': course_data.get('instructorEmail', ''),
                            'fullName': full_name
                        },
                        'course': {
                            'id': course_data.get('id', ''),
                            'termCode': course_data.get('termCode', ''),
                            'termName': course_data.get('termName', ''),
                            'campusCode': course_data.get('campusCode', ''),
                            'campusName': course_data.get('campusName', ''),
                            'collegeCode': course_data.get('collegeCode', ''),
                            'collegeName': course_data.get('collegeName', ''),
                            'departmentCode': course_data.get('departmentCode', ''),
                            'departmentName': course_data.get('departmentName', ''),
                            'subjectCode': course_data.get('subjectCode', ''),
                            'courseNumber': course_data.get('courseNumber', ''),
                            'courseSequence': course_data.get('courseSequence', ''),
                            'courseTitle': course_data.get('courseTitle', ''),
                            'crn': course_data.get('crn', ''),
                            'syllabusStatus': course_data.get('syllabusStatus', 'Pending'),
                            'active': course_data.get('active', True)
                        }
                    }
                    
                    # Only include active courses
                    if course_data.get('active', True):
                        self.syllabi_data.append(syllabi_entry)
                        
                        if has_pdf:
                            self.uploaded_syllabi.append(syllabi_entry)
                        else:
                            self.missing_syllabi.append(syllabi_entry)
                        
                except Exception as e:
                    print(f"Error processing {json_file}: {e}")
        
        print(f"Loaded {len(self.syllabi_data)} total syllabi entries")
        print(f"Uploaded: {len(self.uploaded_syllabi)} | Missing: {len(self.missing_syllabi)}")
    
    def generate_analysis_data(self):
        """Generate analysis data for missing syllabi"""
        analysis = {
            'summary': {
                'total': len(self.syllabi_data),
                'uploaded': len(self.uploaded_syllabi),
                'missing': len(self.missing_syllabi),
                'upload_rate': round((len(self.uploaded_syllabi) / len(self.syllabi_data)) * 100, 1) if self.syllabi_data else 0
            },
            'by_term': defaultdict(list),
            'by_college': defaultdict(list),
            'by_campus': defaultdict(list),
            'by_subject': defaultdict(list)
        }
        
        # Group missing syllabi by categories
        for syllabus in self.missing_syllabi:
            # By term
            term_key = (syllabus['course']['termCode'], syllabus['course']['termName'])
            analysis['by_term'][term_key].append(syllabus)
            
            # By college
            college_key = (syllabus['course']['collegeCode'], syllabus['course']['collegeName'])
            analysis['by_college'][college_key].append(syllabus)
            
            # By campus
            campus_key = (syllabus['course']['campusCode'], syllabus['course']['campusName'])
            analysis['by_campus'][campus_key].append(syllabus)
            
            # By subject (only code, no name)
            subject_key = syllabus['course']['subjectCode']
            analysis['by_subject'][subject_key].append(syllabus)
        
        # Add department data as subcategories of colleges
        analysis['by_college_with_departments'] = defaultdict(lambda: defaultdict(list))
        for syllabus in self.missing_syllabi:
            college_key = (syllabus['course']['collegeCode'], syllabus['course']['collegeName'])
            dept_key = (syllabus['course']['departmentCode'], syllabus['course']['departmentName'])
            analysis['by_college_with_departments'][college_key][dept_key].append(syllabus)
        
        return analysis
    
    def generate_css(self):
        """Generate CSS styles for the analysis page"""
        css_content = """
/* GSU Syllabi Analysis - Official GSU Colors and Fonts */
@import url('https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&family=Oswald:wght@300;400;500;600;700&display=swap');

:root {
    --gsu-blue: #0039a6;
    --gsu-cool-blue: #0066cc;
    --gsu-dark-blue: #004080;
    --gsu-red: #d32f2f;
    --gsu-light-red: #ffebee;
    --gsu-cool-gray: #666666;
    --gsu-light-gray: #f5f5f5;
    --gsu-light-blue: #e3f2fd;
    --gsu-white: #ffffff;
    --gsu-black: #000000;
    --background-color: #ffffff;
    --border-color: #e0e0e0;
}

* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Lato', sans-serif;
    line-height: 1.6;
    color: var(--text-color);
    background-color: var(--background-color);
}

.container {
    max-width: 1400px;
    margin: 0 auto;
    padding: 0 20px;
}

/* Header */
.header {
    background: linear-gradient(135deg, var(--gsu-blue), var(--gsu-cool-blue));
    color: var(--gsu-white);
    padding: 2rem 0;
    margin-bottom: 2rem;
}

.header-content {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2rem;
    flex-wrap: wrap;
}

.header-logo {
    flex-shrink: 0;
}

.header-logo img {
    height: 80px;
    width: auto;
    box-shadow: 0 2px 12px rgba(0,0,0,0.15);
    background: transparent;
    border-radius: 8px;
}

.header-text {
    text-align: center;
}

.header h1 {
    font-family: 'Oswald', sans-serif;
    font-size: 2.5rem;
    font-weight: 600;
    margin-bottom: 0.5rem;
    text-transform: uppercase;
    letter-spacing: 2px;
}

.header p {
    font-size: 1.1rem;
    opacity: 0.95;
    font-weight: 300;
}

.header-links {
    margin-top: 1rem;
}

.back-link {
    display: inline-block;
    background: rgba(255, 255, 255, 0.2);
    color: var(--gsu-white);
    text-decoration: none;
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-weight: 500;
    transition: all 0.3s ease;
    border: 1px solid rgba(255, 255, 255, 0.3);
}

.back-link:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

/* Summary Stats */
.summary-stats {
    background: var(--gsu-white);
    padding: 2.5rem;
    border-radius: 12px;
    margin-bottom: 2rem;
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.1);
    border: 1px solid rgba(0, 57, 166, 0.1);
}

.summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 2rem;
}

.summary-item {
    text-align: center;
    padding: 1.5rem;
    border-radius: 8px;
    background: linear-gradient(135deg, var(--gsu-light-blue), var(--gsu-cool-blue));
    color: var(--gsu-white);
}

.summary-number {
    font-family: 'Oswald', sans-serif;
    font-size: 2.5rem;
    font-weight: 600;
    display: block;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.summary-label {
    font-size: 0.9rem;
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 500;
    margin-top: 0.5rem;
    opacity: 0.9;
}

.summary-rate {
    background: linear-gradient(135deg, var(--gsu-red), #d63384);
}

/* Analysis Sections */
.analysis-section {
    background: var(--gsu-white);
    border-radius: 12px;
    margin-bottom: 2rem;
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.1);
    border: 1px solid rgba(0, 57, 166, 0.1);
    overflow: hidden;
}

/* Section Header */
.section-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1.5rem;
    padding: 1.5rem;
    background: var(--gsu-light-gray);
    border-radius: 12px;
    border-left: 4px solid var(--gsu-cool-blue);
    transition: all 0.3s ease;
    cursor: pointer;
}

.section-header:hover {
    background: var(--gsu-white);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.section-header-content {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    flex: 1;
}

.section-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border-radius: 50%;
    cursor: pointer;
    transition: all 0.3s ease;
    flex-shrink: 0;
}

.section-toggle:hover {
    background: var(--gsu-dark-blue);
    transform: scale(1.1);
}

.toggle-icon {
    font-size: 1.2rem;
    font-weight: bold;
}

.section-header h2 {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--gsu-cool-blue);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin: 0;
    flex: 1;
}

.section-stats {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    font-size: 0.9rem;
    opacity: 0.9;
    min-width: 250px;
}

.section-counts {
    display: flex;
    gap: 1rem;
    align-items: center;
    flex-wrap: wrap;
}

.section-total {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    padding: 0.5rem 1rem;
    border-radius: 25px;
    font-weight: 600;
    font-size: 0.9rem;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-missing {
    background: var(--gsu-red);
    color: var(--gsu-white);
    padding: 0.5rem 1rem;
    border-radius: 25px;
    font-weight: 600;
    font-size: 0.9rem;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-percentage {
    opacity: 0.8;
    font-size: 0.9rem;
    padding: 0.25rem 0;
    color: var(--gsu-cool-gray);
}

.section-content {
    padding: 2rem;
}

/* Category Grid */
.category-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 1.5rem;
}

.category-card {
    background: var(--gsu-white);
    border: 1px solid var(--gsu-light-gray);
    border-radius: 12px;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
}

.category-card:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
    transform: translateY(-2px);
}

.category-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.5rem;
    margin-bottom: 1.5rem;
    padding: 2rem;
    background: var(--gsu-light-gray);
    border-radius: 8px;
}

.category-info {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    flex: 1;
    min-width: 0;
}

.category-title-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 2rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--gsu-light-gray);
}

.category-name {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--gsu-cool-blue);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    flex: 1;
    min-width: 0;
}

.category-stats {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
    min-width: 0;
}

.count-row {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    flex-wrap: wrap;
}

.total-count {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    padding: 0.5rem 1rem;
    border-radius: 25px;
    font-weight: 600;
    font-size: 0.9rem;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.missing-count {
    background: var(--gsu-red);
    color: var(--gsu-white);
    padding: 0.5rem 1rem;
    border-radius: 25px;
    font-weight: 600;
    font-size: 0.9rem;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.category-percentage {
    color: var(--gsu-cool-gray);
    font-size: 0.9rem;
    font-weight: 500;
    padding: 0.25rem 0;
}

.category-list {
    margin-top: 2rem;
    padding-top: 2rem;
    border-top: 1px solid var(--gsu-light-gray);
}

.category-item {
    padding: 1.5rem;
    margin-bottom: 1rem;
    background: var(--gsu-light-gray);
    border-radius: 8px;
    border-left: 3px solid var(--gsu-cool-blue);
}

.category-item:last-child {
    margin-bottom: 0;
}

.course-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
}

.course-title {
    font-weight: 600;
    color: var(--gsu-cool-blue);
    margin-bottom: 0.25rem;
    font-size: 1rem;
}

.course-stats {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    background: var(--gsu-light-blue);
    padding: 0.3rem 0.75rem;
    border-radius: 15px;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--gsu-blue);
}

.course-total {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    padding: 0.25rem 0.75rem;
    border-radius: 15px;
    font-weight: 600;
    font-size: 0.8rem;
}

.course-missing {
    background: var(--gsu-red);
    color: var(--gsu-white);
    padding: 0.25rem 0.75rem;
    border-radius: 15px;
    font-weight: 600;
    font-size: 0.8rem;
}

.course-details {
    color: var(--gsu-cool-gray);
    font-size: 0.9rem;
    margin-bottom: 0.5rem;
}

.instructor {
    color: var(--gsu-cool-blue);
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: underline;
}

/* Progress Bar */
.progress-container {
    margin-top: 1rem;
}

.progress-bar {
    width: 100%;
    height: 8px;
    background: var(--border-color);
    border-radius: 4px;
    overflow: hidden;
}

.progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--gsu-red), #d63384);
    transition: width 0.3s ease;
}

/* College with Departments */
.college-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
    gap: 2rem;
}

.college-card {
    background: var(--gsu-white);
    border: 1px solid var(--gsu-light-gray);
    border-radius: 12px;
    padding: 1.5rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
}

.college-card:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
    transform: translateY(-2px);
}

.college-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.5rem;
    margin-bottom: 1.5rem;
    padding: 1.5rem;
    background: var(--gsu-light-gray);
    border-radius: 8px;
    transition: all 0.3s ease;
    cursor: pointer;
}

.college-header:hover {
    background: var(--gsu-white);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.college-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border-radius: 50%;
    cursor: pointer;
    transition: all 0.3s ease;
    flex-shrink: 0;
}

.college-toggle:hover {
    background: var(--gsu-dark-blue);
    transform: scale(1.1);
}

.college-info {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    flex: 1;
    min-width: 0;
}

.college-title-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 2rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--gsu-light-gray);
}

.college-name {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--gsu-cool-blue);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    flex: 1;
    min-width: 0;
}

.college-stats {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
    min-width: 0;
}

.college-export {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 200px;
    flex-shrink: 0;
    margin-left: 1rem;
}

.college-export-btn {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border: none;
    padding: 0.75rem;
    border-radius: 8px;
    font-weight: 600;
    font-size: 1.2rem;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.college-export-btn:hover {
    background: var(--gsu-dark-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.departments-list {
    margin-top: 1.5rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--gsu-light-gray);
}

.department-item {
    padding: 1.5rem;
    margin-bottom: 1rem;
    background: var(--gsu-light-gray);
    border-radius: 8px;
    border-left: 3px solid var(--gsu-cool-blue);
}

.department-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.5rem;
    margin-bottom: 1rem;
    padding: 1rem;
    background: var(--gsu-white);
    border-radius: 6px;
}

.department-info {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    flex: 1;
    min-width: 0;
}

.department-title-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1.5rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--gsu-light-gray);
}

.department-name {
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--gsu-cool-blue);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    flex: 1;
    min-width: 0;
}

.department-stats {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    align-items: flex-start;
}

.department-export {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 180px;
    flex-shrink: 0;
    margin-left: 1rem;
}

.department-export-btn {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border: none;
    padding: 0.75rem;
    border-radius: 8px;
    font-weight: 600;
    font-size: 1.2rem;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.department-export-btn:hover {
    background: var(--gsu-dark-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.department-courses {
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--gsu-light-gray);
}

.course-item {
    padding: 1rem;
    margin-bottom: 0.75rem;
    background: var(--gsu-white);
    border-radius: 6px;
    border-left: 2px solid var(--gsu-cool-blue);
}

.course-item:last-child {
    margin-bottom: 0;
}

/* Responsive */
@media (max-width: 768px) {
    .header-content {
        flex-direction: column;
        gap: 1rem;
    }
    
    .header-logo img {
        height: 60px;
    }
    
    .header h1 {
        font-size: 2rem;
    }
    
    .category-grid {
        grid-template-columns: 1fr;
    }
    
    .summary-grid {
        grid-template-columns: repeat(2, 1fr);
    }
    
    .section-content {
        padding: 1rem;
    }
    
    .section-stats {
        flex-direction: column;
        gap: 0.5rem;
    }
    
    .section-counts {
        flex-direction: column;
        gap: 0.5rem;
        align-items: center;
    }
    
    .export-controls {
        text-align: center;
        margin-bottom: 1.5rem;
    }
    
    .export-btn {
        width: 100%;
        max-width: 300px;
    }
    
    .category-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        padding: 1.5rem;
    }
    
    .category-title-section {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        text-align: center;
    }
    
    .category-stats {
        align-items: center;
        text-align: center;
    }
    
    .count-row {
        flex-direction: column;
        gap: 0.75rem;
        align-items: center;
    }
    
    .subsection-export {
        text-align: center;
        margin-top: 1rem;
        margin-left: 0;
        min-width: auto;
        width: 100%;
    }
    
    .subsection-export-btn {
        width: 48px;
        height: 48px;
        max-width: none;
    }
    
    .college-grid {
        grid-template-columns: 1fr;
    }
    
    .college-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        padding: 1.5rem;
    }
    
    .college-title-section {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        text-align: center;
    }
    
    .college-export {
        text-align: center;
        margin-top: 1rem;
        margin-left: 0;
        min-width: auto;
        width: 100%;
    }
    
    .college-toggle {
        width: 36px;
        height: 36px;
    }
    
    .department-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        padding: 1rem;
    }
    
    .department-title-section {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        text-align: center;
    }
    
    .department-export {
        text-align: center;
        margin-top: 1rem;
        margin-left: 0;
        min-width: auto;
        width: 100%;
    }
}

/* Loading animation */
.loading {
    text-align: center;
    padding: 3rem;
    color: var(--gsu-cool-gray);
    font-size: 1.1rem;
}

/* No results */
.no-results {
    text-align: center;
    padding: 4rem 2rem;
    color: var(--gsu-cool-gray);
    font-size: 1.2rem;
    background: var(--gsu-white);
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0, 57, 166, 0.1);
}

.no-results::before {
    content: '📊';
    font-size: 3rem;
    display: block;
    margin-bottom: 1rem;
}

/* Export Controls */
.export-controls {
    margin-bottom: 2rem;
    padding: 1rem;
    background: var(--gsu-light-gray);
    border-radius: 8px;
    text-align: center;
}

.export-btn {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border: none;
    padding: 1rem 2rem;
    border-radius: 8px;
    font-weight: 600;
    font-size: 1rem;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
}

.export-btn:hover {
    background: var(--gsu-dark-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.export-btn:active {
    transform: translateY(0);
}

/* Subsection Export Buttons */
.subsection-export {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 200px;
    flex-shrink: 0;
    margin-left: 1rem;
}

.subsection-export-btn {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    border: none;
    padding: 0.75rem;
    border-radius: 8px;
    font-weight: 600;
    font-size: 1.2rem;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}
    text-align: center;
    width: 100%;
}

.subsection-export-btn:hover {
    background: var(--gsu-dark-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.subsection-export-btn:active {
    transform: translateY(0);
}

/* Export Success Message */
.export-success {
    position: fixed;
    top: 20px;
    right: 20px;
    background: #28a745;
    color: white;
    padding: 1rem 1.5rem;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 1000;
    animation: slideIn 0.3s ease;
}

@keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}

@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}
"""
        
        with open(self.output_dir / 'assets' / 'analysis-styles.css', 'w') as f:
            f.write(css_content)
    
    def generate_analysis_html(self, analysis_data):
        """Generate the analysis HTML page"""
        
        # Generate summary stats
        summary_html = f"""
        <div class="summary-stats">
            <div class="summary-grid">
                <div class="summary-item">
                    <span class="summary-number">{analysis_data['summary']['total']}</span>
                    <span class="summary-label">Total Syllabi</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number">{analysis_data['summary']['uploaded']}</span>
                    <span class="summary-label">Uploaded</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number">{analysis_data['summary']['missing']}</span>
                    <span class="summary-label">Missing</span>
                </div>
                <div class="summary-item summary-rate">
                    <span class="summary-number">{analysis_data['summary']['upload_rate']}%</span>
                    <span class="summary-label">Upload Rate</span>
                </div>
            </div>
        </div>
        """
        
        # Generate category sections
        def generate_category_section(title, data, key_name="name", is_collapsible=True):
            if not data:
                return f"""
                <div class="analysis-section">
                    <div class="section-header">
                        <h2>{title}</h2>
                    </div>
                    <div class="section-content">
                        <div class="no-results">No missing syllabi found for this category.</div>
                    </div>
                </div>
                """
            
            # Sort by count (descending)
            sorted_data = sorted(data.items(), key=lambda x: len(x[1]), reverse=True)
            
            # Calculate total count for this category
            total_in_category = sum(len(items) for _, items in sorted_data)
            
            # Generate main category export button
            main_export_button = f"""
            <div class="export-controls">
                <button class="export-btn" onclick="exportToCSV('{title.replace(' ', '_').lower()}', '{title}')" title="Export all {title} data to CSV">
                    📊 Export {title} to CSV
                </button>
            </div>
            """
            
            category_cards = []
            for key, items in sorted_data:
                # Handle different key formats
                if isinstance(key, tuple):
                    code, name = key
                    display_name = name if name else code
                else:
                    # For subjects and other single-value keys
                    display_name = key
                
                # Calculate percentage of missing syllabi to total syllabi for this subsection
                # We need to find the total syllabi count for this specific subsection
                subsection_total = 0
                for syllabus in self.syllabi_data:
                    if title == "Missing by Term":
                        if syllabus['course']['termCode'] == key[0] if isinstance(key, tuple) else key:
                            subsection_total += 1
                    elif title == "Missing by Department":
                        if syllabus['course']['departmentCode'] == key[0] if isinstance(key, tuple) else key:
                            subsection_total += 1
                    elif title == "Missing by College":
                        if syllabus['course']['collegeCode'] == key[0] if isinstance(key, tuple) else key:
                            subsection_total += 1
                    elif title == "Missing by Campus":
                        if syllabus['course']['campusCode'] == key[0] if isinstance(key, tuple) else key:
                            subsection_total += 1
                    elif title == "Missing by Subject":
                        if syllabus['course']['subjectCode'] == key:
                            subsection_total += 1
                    elif title == "Missing by Instructor":
                        if syllabus['instructor']['fullName'] == key:
                            subsection_total += 1
                
                # Calculate percentage of missing to total for this subsection
                missing_count = len(items)
                if subsection_total > 0:
                    subsection_percentage = round((missing_count / subsection_total) * 100, 1)
                    percentage_text = f"({subsection_percentage}% of total syllabi)"
                else:
                    percentage_text = "(0% of total syllabi)"
                
                # Create export data for this specific subsection
                subsection_export_data = []
                for item in items:
                    subsection_export_data.append({
                        'category': display_name,
                        'course_title': item['course']['courseTitle'],
                        'subject_code': item['course']['subjectCode'],
                        'course_number': item['course']['courseNumber'],
                        'crn': item['crn'],
                        'instructor': item['instructor']['fullName'],
                        'department': item['course']['departmentName'],
                        'college': item['course']['collegeName'],
                        'term': item['course']['termName'],
                        'campus': item['course']['campusName']
                    })
                
                # Generate subsection export button
                subsection_export_button = f"""
                <div class="subsection-export">
                    <button class="subsection-export-btn" onclick="exportToCSV('{title.replace(' ', '_').lower()}_{display_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')}', '{display_name} - {title}')" title="Download {display_name} missing syllabi data as CSV">
                        ⬇️
                    </button>
                </div>
                """
                
                # Get first 10 items for display
                display_items = items[:10]
                
                category_cards.append(f"""
                <div class="category-card">
                    <div class="category-header">
                        <div class="category-info">
                            <div class="category-title-section">
                                <span class="category-name">{display_name}</span>
                                {subsection_export_button}
                            </div>
                            <div class="category-stats">
                                <div class="count-row">
                                    <span class="total-count">{subsection_total} total syllabi</span>
                                    <span class="missing-count">{missing_count} missing</span>
                                </div>
                                <span class="category-percentage">{percentage_text}</span>
                            </div>
                        </div>
                    </div>
                    <div class="category-list">
                        {''.join([f'''
                        <div class="category-item">
                            <div class="course-title">{item['course']['courseTitle']}</div>
                            <div class="course-details">
                                {item['course']['subjectCode']} {item['course']['courseNumber']} - CRN: {item['crn']}
                            </div>
                            <div class="instructor">{item['instructor']['fullName']}</div>
                        </div>
                        ''' for item in display_items])}
                        {f'<div class="category-item"><em>... and {len(items) - 10} more</em></div>' if len(items) > 10 else ''}
                    </div>
                </div>
                """)
            
            section_id = title.lower().replace(' ', '_').replace('by_', '')
            return f"""
            <div class="analysis-section">
                <div class="section-header" onclick="toggleSection('{section_id}')" style="cursor: pointer;">
                    <div class="section-header-content">
                        <h2>{title}</h2>
                    </div>
                    <div class="section-toggle">
                        <span class="toggle-icon">▼</span>
                    </div>
                </div>
                <div class="section-content" id="content_{section_id}" style="display: none;">
                    {main_export_button}
                    <div class="category-grid">
                        {''.join(category_cards)}
                    </div>
                </div>
            </div>
            """
        
        # Generate college with departments section
        def generate_college_with_departments_section():
            if 'by_college_with_departments' not in analysis_data:
                return ""
            
            colleges_data = analysis_data['by_college_with_departments']
            if not colleges_data:
                return ""
            
            # Calculate total missing syllabi across all colleges
            total_missing = sum(sum(len(dept_items) for dept_items in dept_data.values()) for dept_data in colleges_data.values())
            
            section_html = f"""
            <div class="analysis-section">
                <div class="section-header" onclick="toggleSection('college_with_departments')" style="cursor: pointer;">
                    <div class="section-header-content">
                        <h2>Missing by College (with Departments)</h2>
                    </div>
                    <div class="section-toggle">
                        <span class="toggle-icon">▼</span>
                    </div>
                </div>
                <div class="section-content" id="content_college_with_departments" style="display: none;">
                    <div class="export-controls">
                        <button class="export-btn" onclick="exportToCSV('missing_by_college_with_departments', 'Missing by College with Departments')" title="Export all College with Departments data to CSV">
                            📊 Export College with Departments to CSV
                        </button>
                    </div>
                    <div class="college-grid">
            """
            
            # Sort colleges by total missing syllabi count
            sorted_colleges = sorted(colleges_data.items(), 
                                   key=lambda x: sum(len(dept_items) for dept_items in x[1].values()), 
                                   reverse=True)
            
            for college_key, departments in sorted_colleges:
                college_code, college_name = college_key
                college_total = sum(len(dept_items) for dept_items in departments.values())
                college_id = college_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')
                
                section_html += f"""
                <div class="college-card">
                    <div class="college-header" onclick="toggleCollege('{college_id}')" style="cursor: pointer;">
                        <div class="college-info">
                            <div class="college-title-section">
                                <span class="college-name">{college_name}</span>
                                <div class="college-export">
                                    <button class="college-export-btn" onclick="exportToCSV('missing_by_college_{college_id}', '{college_name} - Missing by College')" title="Download {college_name} missing syllabi data as CSV">
                                        ⬇️
                                    </button>
                                </div>
                            </div>
                            <div class="college-stats">
                                <div class="count-row">
                                    <span class="total-count">{college_total} missing syllabi</span>
                                </div>
                            </div>
                        </div>
                        <div class="college-toggle">
                            <span class="toggle-icon">▶</span>
                        </div>
                    </div>
                    <div class="departments-list" id="departments_{college_id}" style="display: none;">
                """
                
                # Sort departments by missing syllabi count
                sorted_departments = sorted(departments.items(), key=lambda x: len(x[1]), reverse=True)
                
                for dept_key, dept_items in sorted_departments:
                    dept_code, dept_name = dept_key
                    dept_missing = len(dept_items)
                    
                    section_html += f"""
                    <div class="department-item">
                        <div class="department-header">
                            <div class="department-info">
                                <div class="department-title-section">
                                    <span class="department-name">{dept_name}</span>
                                    <div class="department-export">
                                        <button class="college-export-btn" onclick="exportToCSV('missing_by_college_{college_id}_department_{dept_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')}', '{college_name} - {dept_name} - Missing by College Department')" title="Download {dept_name} department missing syllabi data as CSV">
                                            ⬇️
                                        </button>
                                    </div>
                                </div>
                                <div class="department-stats">
                                    <span class="missing-count">{dept_missing} missing syllabi</span>
                                </div>
                            </div>
                        </div>
                        <div class="department-courses">
                            {''.join([f'''
                            <div class="course-item">
                                <div class="course-title">{item['course']['courseTitle']}</div>
                                <div class="course-details">
                                    {item['course']['subjectCode']} {item['course']['courseNumber']} - CRN: {item['crn']}
                                </div>
                                <div class="instructor">{item['instructor']['fullName']}</div>
                            </div>
                            ''' for item in dept_items[:5]])}
                            {f'<div class="course-item"><em>... and {len(dept_items) - 5} more</em></div>' if len(dept_items) > 5 else ''}
                        </div>
                    </div>
                    """
                
                section_html += """
                    </div>
                </div>
                """
            
            section_html += """
                    </div>
                </div>
            </div>
            """
            
            return section_html
        
        # Prepare all export data for JavaScript
        all_export_data = {
            'missing_by_term': [],
            'missing_by_college': [],
            'missing_by_campus': [],
            'missing_by_subject': []
        }
        
        # Populate export data for each category
        for syllabus in self.missing_syllabi:
            # By term
            term_key = (syllabus['course']['termCode'], syllabus['course']['termName'])
            all_export_data['missing_by_term'].append({
                'category': syllabus['course']['termName'],
                'course_title': syllabus['course']['courseTitle'],
                'subject_code': syllabus['course']['subjectCode'],
                'course_number': syllabus['course']['courseNumber'],
                'crn': syllabus['crn'],
                'instructor': syllabus['instructor']['fullName'],
                'department': syllabus['course']['departmentName'],
                'college': syllabus['course']['collegeName'],
                'term': syllabus['course']['termName'],
                'campus': syllabus['course']['campusName']
            })
            
            # By college
            college_key = (syllabus['course']['collegeCode'], syllabus['course']['collegeName'])
            all_export_data['missing_by_college'].append({
                'category': syllabus['course']['collegeName'],
                'course_title': syllabus['course']['courseTitle'],
                'subject_code': syllabus['course']['subjectCode'],
                'course_number': syllabus['course']['courseNumber'],
                'crn': syllabus['crn'],
                'instructor': syllabus['instructor']['fullName'],
                'department': syllabus['course']['departmentName'],
                'college': syllabus['course']['collegeName'],
                'term': syllabus['course']['termName'],
                'campus': syllabus['course']['campusName']
            })
            
            # By campus
            campus_key = (syllabus['course']['campusCode'], syllabus['course']['campusName'])
            all_export_data['missing_by_campus'].append({
                'category': syllabus['course']['campusName'],
                'course_title': syllabus['course']['courseTitle'],
                'subject_code': syllabus['course']['subjectCode'],
                'course_number': syllabus['course']['courseNumber'],
                'crn': syllabus['crn'],
                'instructor': syllabus['instructor']['fullName'],
                'department': syllabus['course']['departmentName'],
                'college': syllabus['course']['collegeName'],
                'term': syllabus['course']['termName'],
                'campus': syllabus['course']['campusName']
            })
            
            # By subject
            subject_key = syllabus['course']['subjectCode']
            all_export_data['missing_by_subject'].append({
                'category': syllabus['course']['subjectCode'],
                'course_title': syllabus['course']['courseTitle'],
                'subject_code': syllabus['course']['subjectCode'],
                'course_number': syllabus['course']['courseNumber'],
                'crn': syllabus['crn'],
                'instructor': syllabus['instructor']['fullName'],
                'department': syllabus['course']['departmentName'],
                'college': syllabus['course']['collegeName'],
                'term': syllabus['course']['termName'],
                'campus': syllabus['course']['campusName']
            })
            

        
        # Add granular subsection data for individual exports
        category_keys = ['by_term', 'by_college', 'by_campus', 'by_subject']
        for title in category_keys:
            if title in analysis_data:
                data = analysis_data[title]
                sorted_data = sorted(data.items(), key=lambda x: len(x[1]), reverse=True)
                for key, items in sorted_data:
                    if isinstance(key, tuple):
                        code, name = key
                        display_name = name if name else code
                    else:
                        display_name = key
                    
                    # Create safe key for JavaScript that matches the onclick calls
                    safe_key = f"missing_{title.replace('by_', '').replace(' ', '_')}_{display_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')}"
                    
                    all_export_data[safe_key] = []
                    for item in items:
                        all_export_data[safe_key].append({
                            'category': display_name,
                            'course_title': item['course']['courseTitle'],
                            'subject_code': item['course']['subjectCode'],
                            'course_number': item['course']['courseNumber'],
                            'crn': item['crn'],
                            'instructor': item['instructor']['fullName'],
                            'department': item['course']['departmentName'],
                            'college': item['course']['collegeName'],
                            'term': item['course']['termName'],
                            'campus': item['course']['campusName']
                        })
        
        # Add college with departments data for nested export structure
        if 'by_college_with_departments' in analysis_data:
            for college_key, departments in analysis_data['by_college_with_departments'].items():
                college_code, college_name = college_key
                for dept_key, items in departments.items():
                    dept_code, dept_name = dept_key
                    
                    # Create safe key for JavaScript
                    safe_key = f"missing_by_college_{college_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')}_department_{dept_name.replace(' ', '_').replace(',', '').replace('&', 'and').replace('(', '').replace(')', '')}"
                    
                    all_export_data[safe_key] = []
                    for item in items:
                        all_export_data[safe_key].append({
                            'category': f"{college_name} - {dept_name}",
                            'course_title': item['course']['courseTitle'],
                            'subject_code': item['course']['subjectCode'],
                            'course_number': item['course']['courseNumber'],
                            'crn': item['crn'],
                            'instructor': item['instructor']['fullName'],
                            'department': item['course']['departmentName'],
                            'college': item['course']['collegeName'],
                            'term': item['course']['termName'],
                            'campus': item['course']['campusName']
                        })
        
        html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GSU Syllabi Analysis - Missing Uploads</title>
    <link rel="stylesheet" href="assets/analysis-styles.css">
</head>
<body>
    <header class="header">
        <div class="container">
            <div class="header-content">
                <div class="header-logo">
                    <img src="assets/logo.png" alt="Georgia State University Logo">
                </div>
                <div class="header-text">
                    <h1>GSU Syllabi Analysis</h1>
                    <p>Missing Syllabus Uploads Breakdown</p>
                    <div class="header-links">
                        <a href="index.html" class="back-link">← Back to Syllabi Repository</a>
                    </div>
                </div>
            </div>
        </div>
    </header>
    
    <main class="container">
        {summary_html}
        
        {generate_category_section("Missing by Term", analysis_data['by_term'])}
        {generate_college_with_departments_section()}
        {generate_category_section("Missing by College", analysis_data['by_college'])}
        {generate_category_section("Missing by Campus", analysis_data['by_campus'])}
        {generate_category_section("Missing by Subject", analysis_data['by_subject'])}
    </main>
    
    <footer class="footer">
        <div class="container">
            <p>&copy; {datetime.now().year} Georgia State University. All rights reserved.</p>
            <p>Analysis generated on {datetime.now().strftime('%B %d, %Y at %I:%M %p')}</p>
        </div>
    </footer>
    
    <script>
        // Toggle section visibility
        function toggleSection(sectionId) {{
            const content = document.getElementById('content_' + sectionId);
            const toggleIcon = content.previousElementSibling.querySelector('.toggle-icon');
            
            if (content.style.display === 'none') {{
                content.style.display = 'block';
                toggleIcon.textContent = '▼';
            }} else {{
                content.style.display = 'none';
                toggleIcon.textContent = '▶';
            }}
        }}
        
        // Toggle college departments visibility
        function toggleCollege(collegeId) {{
            const departments = document.getElementById('departments_' + collegeId);
            const toggleIcon = departments.previousElementSibling.querySelector('.toggle-icon');
            
            if (departments.style.display === 'none') {{
                departments.style.display = 'block';
                toggleIcon.textContent = '▼';
            }} else {{
                departments.style.display = 'none';
                toggleIcon.textContent = '▶';
            }}
        }}
        
        // Export data stored globally
        const exportData = {json.dumps(all_export_data, indent=2)};
        
        // Export functionality
        function exportToCSV(categoryKey, categoryName) {{
            const data = exportData[categoryKey];
            if (!data || data.length === 0) {{
                alert('No data to export for this category.');
                return;
            }}
            
            // Create CSV content
            const headers = [
                'Category', 'Course Title', 'Subject Code', 'Course Number', 'CRN', 
                'Instructor', 'Department', 'College', 'Term', 'Campus'
            ];
            
            const csvContent = [
                headers.join(','),
                ...data.map(row => [
                    `"${{row.category}}"`,
                    `"${{row.course_title}}"`,
                    `"${{row.subject_code}}"`,
                    `"${{row.course_number}}"`,
                    `"${{row.crn}}"`,
                    `"${{row.instructor}}"`,
                    `"${{row.department}}"`,
                    `"${{row.college}}"`,
                    `"${{row.term}}"`,
                    `"${{row.campus}}"`
                ].join(','))
            ].join('\\n');
            
            // Create and download file
            const blob = new Blob([csvContent], {{ type: 'text/csv;charset=utf-8;' }});
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `gsu_missing_syllabi_${{categoryKey}}_${{new Date().toISOString().split('T')[0]}}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Show success message
            showExportSuccess(categoryName);
        }}
        
        // Add success message for exports
        function showExportSuccess(categoryName) {{
            const message = document.createElement('div');
            message.className = 'export-success';
            message.textContent = `${{categoryName}} data exported successfully!`;
            message.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: #28a745;
                color: white;
                padding: 1rem 1.5rem;
                border-radius: 6px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 1000;
                animation: slideIn 0.3s ease;
            `;
            
            document.body.appendChild(message);
            
            setTimeout(() => {{
                message.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {{
                    document.body.removeChild(message);
                }}, 300);
            }}, 3000);
        }}
        
        // Add CSS animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {{
                from {{ transform: translateX(100%); opacity: 0; }}
                to {{ transform: translateX(0); opacity: 1; }}
            }}
            @keyframes slideOut {{
                from {{ transform: translateX(0); opacity: 1; }}
                to {{ transform: translateX(100%); opacity: 0; }}
            }}
        `;
        document.head.appendChild(style);
    </script>
</body>
</html>"""
        
        with open(self.output_dir / 'analysis.html', 'w', encoding='utf-8') as f:
            f.write(html_content)
    
    def generate(self):
        """Generate the complete analysis page"""
        print("Starting syllabi analysis generation...")
        
        # Load data
        self.load_syllabi_data()
        
        # Create output directory if it doesn't exist
        self.output_dir.mkdir(parents=True, exist_ok=True)
        (self.output_dir / 'assets').mkdir(exist_ok=True)
        
        # Generate analysis data
        analysis_data = self.generate_analysis_data()
        
        # Generate assets
        self.generate_css()
        
        # Generate analysis page
        self.generate_analysis_html(analysis_data)
        
        print(f"Analysis page generated successfully in '{self.output_dir}/analysis.html'")
        print(f"Analysis Summary:")
        print(f"  - Total syllabi: {analysis_data['summary']['total']}")
        print(f"  - Uploaded: {analysis_data['summary']['uploaded']}")
        print(f"  - Missing: {analysis_data['summary']['missing']}")
        print(f"  - Upload rate: {analysis_data['summary']['upload_rate']}%")
        print(f"  - Categories analyzed: {len(analysis_data['by_term'])} terms, {len(analysis_data['by_college'])} colleges, {len(analysis_data['by_campus'])} campuses, {len(analysis_data['by_subject'])} subjects")

def main():
    parser = argparse.ArgumentParser(description='Generate an analysis page for missing syllabi')
    parser.add_argument('--source', default='source', help='Source directory containing syllabi files')
    parser.add_argument('--output', default='dist', help='Output directory for generated analysis')
    
    args = parser.parse_args()
    
    generator = SyllabiAnalysisGenerator(args.source, args.output)
    generator.generate()

if __name__ == '__main__':
    main()
