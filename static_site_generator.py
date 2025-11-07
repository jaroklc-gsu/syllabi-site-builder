#!/usr/bin/env python3
"""
Static Site Generator for Syllabi Documents

This script processes syllabus PDF and JSON files from the source directory
and generates a static website with navigation and search capabilities.
"""

import os
import json
import shutil
from pathlib import Path
from datetime import datetime
from collections import defaultdict
import argparse

class SyllabiSiteGenerator:
    def __init__(self, source_dir="source", output_dir="dist"):
        self.source_dir = Path(source_dir)
        self.output_dir = Path(output_dir)
        self.syllabi_data = []
        self.navigation_data = {
            'terms': set(),
            'departments': set(),
            'colleges': set(),
            'campuses': set(),
            'instructors': set()
        }
        
    def load_syllabi_data(self):
        """Load all syllabus data from JSON files"""
        print("Loading syllabi data...")
        
        for year_dir in self.source_dir.iterdir():
            if not year_dir.is_dir():
                continue
                
            year = year_dir.name
            print(f"Processing year: {year}")
            
            for json_file in year_dir.glob("*.json"):
                try:
                    with open(json_file, 'r', encoding='utf-8') as f:
                        course_data = json.load(f)
                    
                    # Extract CRN from filename (e.g., "54839.json" -> "54839")
                    crn = json_file.stem
                    
                    # Check if corresponding PDF file exists
                    pdf_file = json_file.with_suffix('.pdf')
                    has_pdf = pdf_file.exists()
                    
                    # Format instructor name as "Last, First"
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
                        
                        # Update navigation data using new field names
                        self.navigation_data['terms'].add((course_data.get('termCode', ''), course_data.get('termName', '')))
                        self.navigation_data['departments'].add((course_data.get('departmentCode', ''), course_data.get('departmentName', '')))
                        self.navigation_data['colleges'].add((course_data.get('collegeCode', ''), course_data.get('collegeName', '')))
                        self.navigation_data['campuses'].add((course_data.get('campusCode', ''), course_data.get('campusName', '')))
                        self.navigation_data['instructors'].add(full_name)
                        
                except Exception as e:
                    print(f"Error processing {json_file}: {e}")
        
        # Convert sets to sorted lists for consistent ordering
        self.navigation_data = {k: sorted(list(v)) for k, v in self.navigation_data.items()}
        print(f"Loaded {len(self.syllabi_data)} syllabi entries")
    
    def create_output_directory(self):
        """Create output directory structure"""
        if self.output_dir.exists():
            shutil.rmtree(self.output_dir)
        
        self.output_dir.mkdir(parents=True)
        
        # Create subdirectories
        (self.output_dir / 'assets').mkdir()
        (self.output_dir / 'syllabi').mkdir()
    
    def copy_pdf_files(self):
        """Copy PDF files and logo to output directory"""
        print("Copying PDF files...")
        copied_count = 0
        skipped_count = 0
        
        for entry in self.syllabi_data:
            if entry['has_pdf']:
                source_pdf = self.source_dir / entry['pdf_file']
                dest_pdf = self.output_dir / 'syllabi' / f"{entry['base_filename']}.pdf"
                shutil.copy2(source_pdf, dest_pdf)
                copied_count += 1
            else:
                skipped_count += 1
        
        print(f"Copied {copied_count} PDF files, skipped {skipped_count} missing PDFs")
        
        # Copy logo file
        logo_source = Path('logo.png')
        if logo_source.exists():
            logo_dest = self.output_dir / 'assets' / 'logo.png'
            shutil.copy2(logo_source, logo_dest)
            print("Logo copied to assets directory")
        else:
            print("Warning: logo.png not found in root directory")
    
    def generate_css(self):
        """Generate CSS styles"""
        css_content = """
/* GSU Syllabi Site - Official GSU Colors and Fonts */
@import url('https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&family=Oswald:wght@300;400;500;600;700&display=swap');

:root {
    /* GSU Primary Colors */
    --gsu-blue: rgb(0, 57, 166);
    --gsu-white: rgb(255, 255, 255);
    
    /* GSU Secondary Colors */
    --gsu-red: rgb(198, 12, 48);
    --gsu-cool-blue: rgb(0, 113, 206);
    --gsu-vibrant-blue: rgb(0, 175, 240);
    --gsu-light-blue: rgb(151, 202, 235);
    --gsu-cool-gray: rgb(119, 118, 121);
    
    /* Derived Colors */
    --primary-color: var(--gsu-blue);
    --secondary-color: var(--gsu-cool-blue);
    --accent-color: var(--gsu-red);
    --background-color: #f8f9fa;
    --text-color: var(--gsu-blue);
    --border-color: #dee2e6;
    --success-color: var(--gsu-cool-blue);
    --warning-color: var(--gsu-red);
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
    max-width: 1200px;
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
    /* filter: brightness(0) invert(1); */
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

/* Search */
.search-container {
    margin-bottom: 2rem;
}

.search-box {
    width: 100%;
    max-width: 600px;
    padding: 1rem 1.5rem;
    border: 2px solid var(--border-color);
    border-radius: 8px;
    font-size: 1rem;
    margin: 0 auto;
    display: block;
    font-family: 'Lato', sans-serif;
    transition: all 0.3s ease;
}

.search-box:focus {
    outline: none;
    border-color: var(--gsu-cool-blue);
    box-shadow: 0 0 0 3px rgba(0, 113, 206, 0.1);
}

.search-box::placeholder {
    color: var(--gsu-cool-gray);
}

/* Filters */
.filters {
    display: flex;
    gap: 1rem;
    margin-bottom: 2rem;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
}

.filter-select {
    padding: 0.75rem 1rem;
    border: 2px solid var(--border-color);
    border-radius: 6px;
    background: var(--gsu-white);
    min-width: 180px;
    font-family: 'Lato', sans-serif;
    font-size: 0.95rem;
    color: var(--gsu-blue);
    transition: all 0.3s ease;
}

.filter-select:focus {
    outline: none;
    border-color: var(--gsu-cool-blue);
    box-shadow: 0 0 0 2px rgba(0, 113, 206, 0.1);
}

.reset-btn {
    padding: 0.75rem 1.5rem;
    background: var(--gsu-cool-gray);
    color: var(--gsu-white);
    border: none;
    border-radius: 6px;
    font-family: 'Lato', sans-serif;
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.reset-btn:hover {
    background: var(--gsu-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.2);
}

.result-count {
    text-align: center;
    margin-bottom: 1.5rem;
    color: var(--gsu-cool-gray);
    font-size: 1rem;
    font-weight: 500;
}

/* Stats */
.stats {
    background: var(--gsu-white);
    padding: 2.5rem;
    border-radius: 12px;
    margin-bottom: 2rem;
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.1);
    border: 1px solid rgba(0, 57, 166, 0.1);
}

.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 2rem;
}

.stat-item {
    text-align: center;
}

.stat-number {
    font-family: 'Oswald', sans-serif;
    font-size: 2.5rem;
    font-weight: 600;
    color: var(--gsu-blue);
    display: block;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.stat-label {
    color: var(--gsu-cool-gray);
    font-size: 0.9rem;
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 500;
    margin-top: 0.5rem;
}

/* Grid */
.syllabi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
    gap: 2rem;
    margin-bottom: 2rem;
}

.syllabus-card {
    background: var(--gsu-white);
    border-radius: 12px;
    padding: 2rem;
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.1);
    transition: transform 0.3s ease, box-shadow 0.3s ease;
    border: 1px solid rgba(0, 57, 166, 0.1);
}

.syllabus-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 57, 166, 0.15);
}

.syllabus-card h3 {
    font-family: 'Oswald', sans-serif;
    color: var(--gsu-blue);
    margin-bottom: 0.75rem;
    font-size: 1.3rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 1px;
    line-height: 1.3;
}

.syllabus-card .instructor {
    color: var(--gsu-cool-blue);
    font-weight: 600;
    margin-bottom: 1rem;
    font-size: 1.1rem;
}

.syllabus-card .course-info {
    margin-bottom: 1.5rem;
    font-size: 0.95rem;
    color: var(--gsu-cool-gray);
    line-height: 1.5;
}

.syllabus-card .course-info span {
    display: block;
    margin-bottom: 0.5rem;
    padding: 0.25rem 0;
}

.syllabus-card .course-info strong {
    color: var(--gsu-blue);
    font-weight: 600;
}

.syllabus-card .download-btn {
    display: inline-block;
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
    text-decoration: none;
    padding: 0.875rem 1.75rem;
    border-radius: 6px;
    font-weight: 600;
    font-size: 0.95rem;
    transition: all 0.3s ease;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.syllabus-card .download-btn:hover {
    background: var(--gsu-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.2);
}

/* Status message for missing syllabi */
.syllabus-card .status-message {
    display: inline-block;
    background: var(--gsu-cool-gray);
    color: var(--gsu-white);
    padding: 0.875rem 1.75rem;
    border-radius: 6px;
    font-weight: 500;
    font-size: 0.95rem;
    text-align: center;
    opacity: 0.8;
}

/* Footer */
.footer {
    background: var(--gsu-blue);
    color: var(--gsu-white);
    padding: 3rem 0;
    margin-top: 4rem;
}

.footer-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 2rem;
}

.footer-info {
    text-align: left;
}

.footer-info p {
    font-weight: 300;
    opacity: 0.9;
    margin-bottom: 0.5rem;
}

.footer-info p:last-child {
    margin-bottom: 0;
}

.footer-links {
    text-align: right;
}

.footer-analysis-link {
    display: inline-block;
    background: rgba(255, 255, 255, 0.2);
    color: var(--gsu-white);
    text-decoration: none;
    padding: 0.75rem 1.5rem;
    border-radius: 6px;
    font-weight: 500;
    transition: all 0.3s ease;
    border: 1px solid rgba(255, 255, 255, 0.3);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-size: 0.9rem;
}

.footer-analysis-link:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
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
    
    .syllabi-grid {
        grid-template-columns: 1fr;
    }
    
    .filters {
        flex-direction: column;
        align-items: center;
    }
    
    .filter-select {
        width: 100%;
        max-width: 300px;
    }
    
    .reset-btn {
        width: 100%;
        max-width: 300px;
        margin-top: 0.5rem;
    }
    
    .stats {
        padding: 1.5rem;
    }
    
    .syllabus-card {
        padding: 1.5rem;
    }
    
    .footer-content {
        flex-direction: column;
        text-align: center;
        gap: 1.5rem;
    }
    
    .footer-info {
        text-align: center;
    }
    
    .footer-links {
        text-align: center;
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
    content: '📚';
    font-size: 3rem;
    display: block;
    margin-bottom: 1rem;
}
"""
        
        with open(self.output_dir / 'assets' / 'styles.css', 'w') as f:
            f.write(css_content)
    
    def generate_js(self):
        """Generate JavaScript for search and filtering with state management"""
        js_content = """
// GSU Syllabi Site JavaScript with State Management
console.log('Script loading...');

document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing...');
    
    // Wait a bit to ensure all elements are ready
    setTimeout(function() {
        initializeSite();
    }, 100);
});

function initializeSite() {
    try {
        const searchBox = document.getElementById('searchBox');
        const syllabiGrid = document.getElementById('syllabiGrid');
        const filterSelects = document.querySelectorAll('.filter-select');
        const resetButton = document.getElementById('resetFilters');
        const syllabiData = window.syllabiData || [];
        
        console.log('Initializing site with:', {
            searchBox: !!searchBox,
            syllabiGrid: !!syllabiGrid,
            filterSelects: filterSelects.length,
            resetButton: !!resetButton,
            syllabiData: syllabiData.length
        });
        
        if (!searchBox || !syllabiGrid) {
            console.error('Required elements not found');
            return;
        }
        
        let filteredData = [...syllabiData];
        
        // State management
        const state = {
            search: '',
            filters: {
                term: '',
                department: '',
                college: ''
            }
        };
        
        // URL state management
        function updateURL() {
            const params = new URLSearchParams();
            
            if (state.search) {
                params.set('search', state.search);
            }
            
            Object.entries(state.filters).forEach(([key, value]) => {
                if (value) {
                    params.set(key, value);
                }
            });
            
            const newURL = params.toString() ? 
                `${window.location.pathname}?${params.toString()}` : 
                window.location.pathname;
            
            window.history.replaceState(state, '', newURL);
        }
        
        function loadStateFromURL() {
            const params = new URLSearchParams(window.location.search);
            
            // Load search term
            const searchTerm = params.get('search') || '';
            state.search = searchTerm;
            if (searchBox) {
                searchBox.value = searchTerm;
            }
            
            // Load filters
            const filterKeys = ['term', 'department', 'college'];
            filterKeys.forEach(key => {
                const value = params.get(key) || '';
                state.filters[key] = value;
                
                // Update select elements
                const select = document.querySelector(`select[name="${key}"]`);
                if (select) {
                    select.value = value;
                }
            });
        }
        
        // Search functionality
        function performSearch() {
            const searchTerm = searchBox.value.toLowerCase();
            state.search = searchTerm;
            
            filteredData = syllabiData.filter(syllabus => {
                const searchableText = [
                    syllabus.course.courseTitle,
                    syllabus.course.departmentName,
                    syllabus.course.collegeName,
                    syllabus.course.termName,
                    syllabus.instructor.fullName,
                    `${syllabus.course.subjectCode} ${syllabus.course.courseNumber}`
                ].join(' ').toLowerCase();
                
                return searchableText.includes(searchTerm);
            });
            
            applyFilters();
            updateURL();
        }
        
        // Filter functionality
        function applyFilters() {
            const filters = {};
            filterSelects.forEach(select => {
                if (select.value) {
                    filters[select.name] = select.value;
                    state.filters[select.name] = select.value;
                } else {
                    state.filters[select.name] = '';
                }
            });
            
            let result = filteredData;
            
            Object.keys(filters).forEach(filterKey => {
                result = result.filter(syllabus => {
                    switch(filterKey) {
                        case 'term':
                            return syllabus.course.termCode === filters[filterKey];
                        case 'department':
                            return syllabus.course.departmentCode === filters[filterKey];
                        case 'college':
                            return syllabus.course.collegeCode === filters[filterKey];
                        default:
                            return true;
                    }
                });
            });
            
            renderSyllabi(result);
            updateURL();
        }
        
        // Reset filters
        function resetFilters() {
            // Clear search
            if (searchBox) {
                searchBox.value = '';
                state.search = '';
            }
            
            // Clear all filter selects
            filterSelects.forEach(select => {
                select.value = '';
                state.filters[select.name] = '';
            });
            
            // Reset data and render
            filteredData = [...syllabiData];
            renderSyllabi(syllabiData);
            updateURL();
            
            // Focus on search box
            if (searchBox) {
                searchBox.focus();
            }
        }
        
        // Render syllabi with result count
        function renderSyllabi(syllabi) {
            const resultCount = syllabi.length;
            const totalCount = syllabiData.length;
            
            // Update result count display
            const resultCountElement = document.getElementById('resultCount');
            if (resultCountElement) {
                if (resultCount === totalCount) {
                    resultCountElement.textContent = `Showing all ${totalCount} syllabi`;
                } else {
                    resultCountElement.textContent = `Showing ${resultCount} of ${totalCount} syllabi`;
                }
            }
            
            if (syllabi.length === 0) {
                syllabiGrid.innerHTML = '<div class="no-results">No syllabi found matching your criteria.</div>';
                return;
            }
            
            syllabiGrid.innerHTML = syllabi.map(syllabus => `
                <div class="syllabus-card">
                    <h3>${syllabus.course.courseTitle}</h3>
                    <div class="instructor">${syllabus.instructor.fullName}</div>
                    <div class="course-info">
                        <span><strong>Course:</strong> ${syllabus.course.subjectCode} ${syllabus.course.courseNumber}</span>
                        <span><strong>Department:</strong> ${syllabus.course.departmentName}</span>
                        <span><strong>College:</strong> ${syllabus.course.collegeName}</span>
                        <span><strong>Term:</strong> ${syllabus.course.termName}</span>
                        <span><strong>CRN:</strong> ${syllabus.crn}</span>
                    </div>
                    ${syllabus.has_pdf ? 
                        `<a href="syllabi/${syllabus.base_filename}.pdf" class="download-btn" target="_blank">
                            Download Syllabus
                        </a>` : 
                        `<div class="status-message">
                            📄 Syllabus has not been uploaded yet
                        </div>`
                    }
                </div>
            `).join('');
        }
        
        // Event listeners
        if (searchBox) {
            searchBox.addEventListener('input', performSearch);
            console.log('Search event listener added');
        }
        
        filterSelects.forEach(select => {
            select.addEventListener('change', applyFilters);
        });
        console.log('Filter event listeners added');
        
        if (resetButton) {
            resetButton.addEventListener('click', resetFilters);
            console.log('Reset button event listener added');
        }
        
        // Load initial state from URL
        loadStateFromURL();
        
        // Initial render
        console.log('Rendering initial syllabi');
        if (state.search || Object.values(state.filters).some(v => v)) {
            // Apply current state
            if (state.search) {
                performSearch();
            } else {
                applyFilters();
            }
        } else {
            renderSyllabi(syllabiData);
        }
        
        console.log('Site initialization complete');
        
    } catch (error) {
        console.error('Error in initializeSite:', error);
    }
}
"""
        
        with open(self.output_dir / 'assets' / 'script.js', 'w') as f:
            f.write(js_content)
    
    def generate_index_html(self):
        """Generate the main index.html file"""
        # Prepare filter options
        term_options = '\n'.join([f'<option value="{code}">{desc}</option>' 
                                 for code, desc in sorted(self.navigation_data['terms'])])
        department_options = '\n'.join([f'<option value="{code}">{desc}</option>' 
                                       for code, desc in sorted(self.navigation_data['departments'])])
        college_options = '\n'.join([f'<option value="{code}">{desc}</option>' 
                                    for code, desc in sorted(self.navigation_data['colleges'])])
        
        html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GSU Syllabi Repository</title>
    <link rel="stylesheet" href="assets/styles.css">
</head>
<body>
    <header class="header">
        <div class="container">
            <div class="header-content">
                <div class="header-logo">
                    <img src="assets/logo.png" alt="Georgia State University Logo">
                </div>
                <div class="header-text">
                    <h1>GSU Syllabi Repository</h1>
                    <p>Browse and download course syllabi from Georgia State University</p>
                </div>
            </div>
        </div>
    </header>
    
    <main class="container">
        <div class="stats">
            <div class="stats-grid">
                <div class="stat-item">
                    <span class="stat-number">{len(self.syllabi_data)}</span>
                    <span class="stat-label">Total Syllabi</span>
                </div>
                <div class="stat-item">
                    <span class="stat-number">{len(self.navigation_data['departments'])}</span>
                    <span class="stat-label">Departments</span>
                </div>
                <div class="stat-item">
                    <span class="stat-number">{len(self.navigation_data['colleges'])}</span>
                    <span class="stat-label">Colleges</span>
                </div>
                <div class="stat-item">
                    <span class="stat-number">{len(self.navigation_data['instructors'])}</span>
                    <span class="stat-label">Instructors</span>
                </div>
            </div>
        </div>
        
        <div class="search-container">
            <input type="text" id="searchBox" class="search-box" placeholder="Search syllabi by course title, department, or any other criteria...">
        </div>
        
        <div class="filters">
            <select class="filter-select" name="term">
                <option value="">All Terms</option>
                {term_options}
            </select>
            
            <select class="filter-select" name="department">
                <option value="">All Departments</option>
                {department_options}
            </select>
            
            <select class="filter-select" name="college">
                <option value="">All Colleges</option>
                {college_options}
            </select>
            
            <button id="resetFilters" class="reset-btn">Reset Filters</button>
        </div>
        
        <div id="resultCount" class="result-count">
            Showing all {len(self.syllabi_data)} syllabi
        </div>
        
        <div id="syllabiGrid" class="syllabi-grid">
            <div class="loading">Loading syllabi...</div>
        </div>
    </main>
    
    <footer class="footer">
        <div class="container">
            <div class="footer-content">
                <div class="footer-info">
                    <p>&copy; {datetime.now().year} Georgia State University. All rights reserved.</p>
                    <p>Generated on {datetime.now().strftime('%B %d, %Y at %I:%M %p')}</p>
                </div>
                <div class="footer-links">
                    <!--
                    <a href="analysis.html" class="footer-analysis-link">View Missing Syllabi Analysis</a>
                    -->
                </div>
            </div>
        </div>
    </footer>
    
    <script>
        // Embed syllabi data for JavaScript
        window.syllabiData = {json.dumps(self.syllabi_data, indent=2)};
    </script>
    <script src="assets/script.js"></script>
</body>
</html>"""
        
        with open(self.output_dir / 'index.html', 'w', encoding='utf-8') as f:
            f.write(html_content)
    
    def generate_readme(self):
        """Generate a README file for the generated site"""
        readme_content = f"""# GSU Syllabi Repository

This is a static website containing syllabi documents from Georgia State University.

## Overview

- **Total Syllabi**: {len(self.syllabi_data)}
- **Departments**: {len(self.navigation_data['departments'])}
- **Colleges**: {len(self.navigation_data['colleges'])}
- **Terms**: {len(self.navigation_data['terms'])}
- **Instructors**: {len(self.navigation_data['instructors'])}

## Features

- **Search**: Search across all syllabi by course title, instructor, department, etc.
- **Filtering**: Filter by term, department, college, campus, or instructor
- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **Direct Downloads**: Click to download any syllabus PDF

## Navigation

The site includes navigation for:
- All syllabi
- Departments
- Colleges  
- Terms
- Instructors

## Technical Details

- Generated on: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}
- Source files: {len(self.syllabi_data)} PDF/JSON pairs
- Static site with no server-side dependencies

## Usage

Simply open `index.html` in any modern web browser to browse the syllabi repository.
"""
        
        with open(self.output_dir / 'README.md', 'w', encoding='utf-8') as f:
            f.write(readme_content)
    
    def generate(self):
        """Generate the complete static site"""
        print("Starting static site generation...")
        
        # Load data
        self.load_syllabi_data()
        
        # Create output structure
        self.create_output_directory()
        
        # Copy PDF files
        self.copy_pdf_files()
        
        # Generate assets
        self.generate_css()
        self.generate_js()
        
        # Generate main site
        self.generate_index_html()
        self.generate_readme()
        
        print(f"Static site generated successfully in '{self.output_dir}'")
        print(f"Total syllabi processed: {len(self.syllabi_data)}")
        print(f"Open '{self.output_dir}/index.html' in your browser to view the site")

def main():
    parser = argparse.ArgumentParser(description='Generate a static site for syllabi documents')
    parser.add_argument('--source', default='source', help='Source directory containing syllabi files')
    parser.add_argument('--output', default='dist', help='Output directory for generated site')
    
    args = parser.parse_args()
    
    generator = SyllabiSiteGenerator(args.source, args.output)
    generator.generate()

if __name__ == '__main__':
    main()
