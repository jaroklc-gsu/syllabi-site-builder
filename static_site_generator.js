#!/usr/bin/env node

/**
 * Static Site Generator for Syllabi Documents
 * 
 * This script processes syllabus PDF and JSON files from the source directory
 * and generates a static website with navigation and search capabilities.
 */

const fs = require('fs-extra');
const path = require('path');

class SyllabiSiteGenerator {
    constructor(sourceDir = 'source', outputDir = 'dist') {
        this.sourceDir = sourceDir;
        this.outputDir = outputDir;
        this.syllabiData = [];
        this.navigationData = {
            terms: new Map(),
            departments: new Map(),
            colleges: new Map(),
            campuses: new Map(),
            instructors: new Set()
        };
    }

    async loadSyllabiData() {
        console.log('Loading syllabi data...');
        
        try {
            const yearDirs = await fs.readdir(this.sourceDir);
            
            for (const year of yearDirs) {
                const yearPath = path.join(this.sourceDir, year);
                const yearStats = await fs.stat(yearPath);
                
                if (!yearStats.isDirectory()) {
                    continue;
                }
                
                console.log(`Processing year: ${year}`);
                
                const files = await fs.readdir(yearPath);
                const jsonFiles = files.filter(file => file.endsWith('.json'));
                
                for (const jsonFile of jsonFiles) {
                    try {
                        const jsonPath = path.join(yearPath, jsonFile);
                        const jsonContent = await fs.readFile(jsonPath, 'utf8');
                        const courseData = JSON.parse(jsonContent);
                        
                        // Extract CRN from filename (e.g., "54839.json" -> "54839")
                        const crn = path.parse(jsonFile).name;
                        
                        // Check if corresponding PDF file exists
                        const pdfFile = path.join(yearPath, `${crn}.pdf`);
                        const hasPdf = await fs.pathExists(pdfFile);
                        
                        // Format instructor name as "Last, First"
                        const firstName = (courseData.instructorFirstName || '').trim();
                        const lastName = (courseData.instructorLastName || '').trim();
                        const fullName = lastName && firstName ? 
                            `${lastName}, ${firstName}` : 
                            `${firstName} ${lastName}`.trim();
                        
                        // Check for CV file
                        const instructorId = courseData.instructorId || '';
                        const cvFilename = instructorId ? `${instructorId}.pdf` : null;
                        const cvPath = cvFilename ? path.join(this.sourceDir, 'cv', cvFilename) : null;
                        const hasCv = cvPath ? await fs.pathExists(cvPath) : false;
                        
                        const syllabiEntry = {
                            year: year,
                            crn: crn,
                            baseFilename: crn,
                            jsonFile: path.relative(this.sourceDir, jsonPath),
                            pdfFile: hasPdf ? path.relative(this.sourceDir, pdfFile) : null,
                            hasPdf: hasPdf,
                            instructor: {
                                id: instructorId,
                                firstName: firstName,
                                lastName: lastName,
                                email: courseData.instructorEmail || '',
                                fullName: fullName,
                                hasCv: hasCv,
                                cvFilename: hasCv ? cvFilename : null
                            },
                            course: {
                                id: courseData.id || '',
                                termCode: courseData.termCode || '',
                                termName: courseData.termName || '',
                                campusCode: courseData.campusCode || '',
                                campusName: courseData.campusName || '',
                                collegeCode: courseData.collegeCode || '',
                                collegeName: courseData.collegeName || '',
                                departmentCode: courseData.departmentCode || '',
                                departmentName: courseData.departmentName || '',
                                subjectCode: courseData.subjectCode || '',
                                courseNumber: courseData.courseNumber || '',
                                courseSequence: courseData.courseSequence || '',
                                courseTitle: courseData.courseTitle || '',
                                crn: courseData.crn || '',
                                syllabusStatus: courseData.syllabusStatus || 'Pending',
                                syllabusIsRequired: courseData.syllabusIsRequired === true,
                                active: courseData.active !== false
                            }
                        };
                        
                        // Only include active courses
                        if (courseData.active !== false) {
                            this.syllabiData.push(syllabiEntry);
                            
                            // Update navigation data
                            if (courseData.termCode && courseData.termName) {
                                this.navigationData.terms.set(courseData.termCode, courseData.termName);
                            }
                            if (courseData.departmentCode && courseData.departmentName) {
                                this.navigationData.departments.set(courseData.departmentCode, courseData.departmentName);
                            }
                            if (courseData.collegeCode && courseData.collegeName) {
                                this.navigationData.colleges.set(courseData.collegeCode, courseData.collegeName);
                            }
                            if (courseData.campusCode && courseData.campusName) {
                                this.navigationData.campuses.set(courseData.campusCode, courseData.campusName);
                            }
                            if (fullName) {
                                this.navigationData.instructors.add(fullName);
                            }
                        }
                        
                    } catch (error) {
                        console.error(`Error processing ${jsonFile}:`, error.message);
                    }
                }
            }
            
            // Convert maps and sets to sorted arrays for consistent ordering
            this.navigationData = {
                terms: Array.from(this.navigationData.terms.entries()).sort(([a], [b]) => a.localeCompare(b)),
                departments: Array.from(this.navigationData.departments.entries()).sort(([a], [b]) => a.localeCompare(b)),
                colleges: Array.from(this.navigationData.colleges.entries()).sort(([a], [b]) => a.localeCompare(b)),
                campuses: Array.from(this.navigationData.campuses.entries()).sort(([a], [b]) => a.localeCompare(b)),
                instructors: Array.from(this.navigationData.instructors).sort()
            };
            
            console.log(`Loaded ${this.syllabiData.length} syllabi entries`);
            
        } catch (error) {
            console.error('Error loading syllabi data:', error.message);
            throw error;
        }
    }

    async createOutputDirectory() {
        try {
            if (await fs.pathExists(this.outputDir)) {
                await fs.remove(this.outputDir);
            }
            
            await fs.ensureDir(this.outputDir);
            await fs.ensureDir(path.join(this.outputDir, 'assets'));
            await fs.ensureDir(path.join(this.outputDir, 'syllabi'));
            await fs.ensureDir(path.join(this.outputDir, 'cv'));
            
        } catch (error) {
            console.error('Error creating output directory:', error.message);
            throw error;
        }
    }

    async copyPdfFiles() {
        console.log('Copying PDF files...');
        
        let copiedCount = 0;
        let skippedCount = 0;
        
        try {
            for (const entry of this.syllabiData) {
                if (entry.hasPdf) {
                    const sourcePdf = path.join(this.sourceDir, entry.pdfFile);
                    const destPdf = path.join(this.outputDir, 'syllabi', `${entry.baseFilename}.pdf`);
                    await fs.copy(sourcePdf, destPdf);
                    copiedCount++;
                } else {
                    skippedCount++;
                }
            }
            
            console.log(`Copied ${copiedCount} PDF files, skipped ${skippedCount} missing PDFs`);
            
            // Copy logo file
            const logoSource = 'logo.png';
            if (await fs.pathExists(logoSource)) {
                const logoDest = path.join(this.outputDir, 'assets', 'logo.png');
                await fs.copy(logoSource, logoDest);
                console.log('Logo copied to assets directory');
            } else {
                console.log('Warning: logo.png not found in root directory');
            }
            
            // Copy CV files
            await this.copyCvFiles();
            
        } catch (error) {
            console.error('Error copying PDF files:', error.message);
            throw error;
        }
    }

    async copyCvFiles() {
        console.log('Copying CV files...');
        
        const cvSourceDir = path.join(this.sourceDir, 'cv');
        const cvDestDir = path.join(this.outputDir, 'cv');
        const copiedCvs = new Set();
        let copiedCount = 0;
        
        try {
            // Collect unique CV files from all syllabi entries
            for (const entry of this.syllabiData) {
                if (entry.instructor.hasCv && entry.instructor.cvFilename) {
                    const cvFilename = entry.instructor.cvFilename;
                    
                    // Only copy each CV file once
                    if (!copiedCvs.has(cvFilename)) {
                        const sourceCv = path.join(cvSourceDir, cvFilename);
                        const destCv = path.join(cvDestDir, cvFilename);
                        
                        if (await fs.pathExists(sourceCv)) {
                            await fs.copy(sourceCv, destCv);
                            copiedCvs.add(cvFilename);
                            copiedCount++;
                        }
                    }
                }
            }
            
            console.log(`Copied ${copiedCount} CV files`);
            
        } catch (error) {
            console.error('Error copying CV files:', error.message);
            throw error;
        }
    }

    async generateCSS() {
        const cssContent = `/* GSU Syllabi Site - Official GSU Colors and Fonts */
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

.stats-header {
    margin-bottom: 2rem;
    text-align: center;
}

.selected-term-display {
    font-family: 'Oswald', sans-serif;
    font-size: 1.5rem;
    font-weight: 500;
    color: var(--gsu-blue);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin: 0;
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

/* Policy message for courses not yet covered by policy */
.syllabus-card .status-message.policy-message {
    background: var(--gsu-light-blue);
    color: var(--gsu-blue);
    opacity: 1;
    font-size: 0.9rem;
    line-height: 1.5;
    text-align: left;
    padding: 1rem 1.5rem;
}

/* CV section */
.syllabus-card .cv-section {
    margin-bottom: 1rem;
}

.syllabus-card .cv-link {
    display: inline-block;
    background: var(--gsu-red);
    color: var(--gsu-white);
    text-decoration: none;
    padding: 0.75rem 1.5rem;
    border-radius: 6px;
    font-weight: 600;
    font-size: 0.9rem;
    transition: all 0.3s ease;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.syllabus-card .cv-link:hover {
    background: rgb(170, 10, 41);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(198, 12, 48, 0.3);
}

.syllabus-card .cv-message {
    display: inline-block;
    color: var(--gsu-cool-gray);
    padding: 0.75rem 1.5rem;
    font-size: 0.9rem;
    font-style: italic;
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
}`;
        
        try {
            await fs.writeFile(path.join(this.outputDir, 'assets', 'styles.css'), cssContent);
        } catch (error) {
            console.error('Error generating CSS:', error.message);
            throw error;
        }
    }

    async generateJS() {
        const jsContent = `// GSU Syllabi Site JavaScript with State Management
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
                \`\${window.location.pathname}?\${params.toString()}\` : 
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
            let hasTermInURL = false;
            filterKeys.forEach(key => {
                const value = params.get(key) || '';
                state.filters[key] = value;
                
                // Update select elements
                const select = document.querySelector(\`select[name="\${key}"]\`);
                if (select) {
                    select.value = value;
                    if (key === 'term' && value) {
                        hasTermInURL = true;
                    }
                }
            });
            
            // If no term in URL, set default to latest term (first selected option)
            if (!hasTermInURL) {
                const termSelect = document.querySelector('select[name="term"]');
                if (termSelect && termSelect.options.length > 1) {
                    // Find the selected option (should be the latest term)
                    const selectedOption = termSelect.options[termSelect.selectedIndex];
                    if (selectedOption && selectedOption.value) {
                        state.filters.term = selectedOption.value;
                        termSelect.value = selectedOption.value;
                    }
                }
            }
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
                    \`\${syllabus.course.subjectCode} \${syllabus.course.courseNumber}\`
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
            
            // Clear all filter selects except term (keep latest term selected)
            filterSelects.forEach(select => {
                if (select.name !== 'term') {
                    select.value = '';
                    state.filters[select.name] = '';
                }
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
                    resultCountElement.textContent = \`Showing all \${totalCount} syllabi\`;
                } else {
                    resultCountElement.textContent = \`Showing \${resultCount} of \${totalCount} syllabi\`;
                }
            }
            
            if (syllabi.length === 0) {
                syllabiGrid.innerHTML = '<div class="no-results">No syllabi found matching your criteria.</div>';
                return;
            }
            
            syllabiGrid.innerHTML = syllabi.map(syllabus => {
                // Determine CV link/message
                let cvElement = '';
                if (!syllabus.instructor.id) {
                    cvElement = '<div class="cv-message">Instructor not assigned yet</div>';
                } else if (!syllabus.instructor.hasCv) {
                    cvElement = '<div class="cv-message">Instructor\\'s CV has not been uploaded yet</div>';
                } else {
                    cvElement = '<a href="cv/' + syllabus.instructor.cvFilename + '" class="cv-link" target="_blank">View Instructor CV</a>';
                }
                
                return \`
                <div class="syllabus-card">
                    <h3>\${syllabus.course.courseTitle}</h3>
                    <div class="instructor">\${syllabus.instructor.fullName || 'Instructor not assigned'}</div>
                    <div class="course-info">
                        <span><strong>Course:</strong> \${syllabus.course.subjectCode} \${syllabus.course.courseNumber}</span>
                        <span><strong>Department:</strong> \${syllabus.course.departmentName}</span>
                        <span><strong>College:</strong> \${syllabus.course.collegeName}</span>
                        <span><strong>Term:</strong> \${syllabus.course.termName}</span>
                        <span><strong>CRN:</strong> \${syllabus.crn}</span>
                    </div>
                    <div class="cv-section">
                        \${cvElement}
                    </div>
                    \${syllabus.hasPdf ? 
                        \`<a href="syllabi/\${syllabus.baseFilename}.pdf" class="download-btn" target="_blank">
                            Download Syllabus
                        </a>\` : 
                        (syllabus.course.syllabusIsRequired === false ? 
                            \`<div class="status-message policy-message">
                                Per the Board of Regents syllabus posting requirement which can be found in the USG Academic and Student Affairs Handbook Section 2.8, a public syllabus for this course is not yet required.
                            </div>\` :
                            \`<div class="status-message">
                                📄 Syllabus has not been uploaded yet
                            </div>\`
                        )
                    }
                </div>
            \`;
            }).join('');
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
            updateURL();
        }
        
        console.log('Site initialization complete');
        
    } catch (error) {
        console.error('Error in initializeSite:', error);
    }
}`;
        
        try {
            await fs.writeFile(path.join(this.outputDir, 'assets', 'script.js'), jsContent);
        } catch (error) {
            console.error('Error generating JavaScript:', error.message);
            throw error;
        }
    }

    async generateIndexHTML() {
        // Find the latest term (highest termCode)
        const latestTerm = this.navigationData.terms.length > 0 
            ? this.navigationData.terms[this.navigationData.terms.length - 1][0]
            : '';
        
        // Prepare filter options with latest term selected by default
        const termOptions = this.navigationData.terms
            .map(([code, desc]) => {
                const selected = code === latestTerm ? ' selected' : '';
                return `<option value="${code}"${selected}>${desc}</option>`;
            })
            .join('\n');
        
        const departmentOptions = this.navigationData.departments
            .map(([code, desc]) => `<option value="${code}">${desc}</option>`)
            .join('\n');
        
        const collegeOptions = this.navigationData.colleges
            .map(([code, desc]) => `<option value="${code}">${desc}</option>`)
            .join('\n');
        
        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            hour12: true
        });
        
        const htmlContent = `<!DOCTYPE html>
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
        <div class="search-container">
            <input type="text" id="searchBox" class="search-box" placeholder="Search syllabi by course title, department, or college.">
        </div>
        
        <div class="filters">
            <select class="filter-select" name="term">
                <option value="">All Terms</option>
                ${termOptions}
            </select>
            
            <select class="filter-select" name="department">
                <option value="">All Departments</option>
                ${departmentOptions}
            </select>
            
            <select class="filter-select" name="college">
                <option value="">All Colleges</option>
                ${collegeOptions}
            </select>
            
            <button id="resetFilters" class="reset-btn">Reset Filters</button>
        </div>
        
        <div id="resultCount" class="result-count">
            Showing all ${this.syllabiData.length} syllabi
        </div>
        
        <div id="syllabiGrid" class="syllabi-grid">
            <div class="loading">Loading syllabi...</div>
        </div>
    </main>
    
    <footer class="footer">
        <div class="container">
            <div class="footer-content">
                <div class="footer-info">
                    <p>&copy; ${currentDate.getFullYear()} Georgia State University. All rights reserved.</p>
                    <p>Generated on ${formattedDate}</p>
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
        window.syllabiData = ${JSON.stringify(this.syllabiData, null, 2)};
    </script>
    <script src="assets/script.js"></script>
</body>
</html>`;
        
        try {
            await fs.writeFile(path.join(this.outputDir, 'index.html'), htmlContent, 'utf8');
        } catch (error) {
            console.error('Error generating index HTML:', error.message);
            throw error;
        }
    }

    async generateReadme() {
        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            hour12: true
        });
        
        const readmeContent = `# GSU Syllabi Repository

This is a static website containing syllabi documents from Georgia State University.

## Overview

- **Total Syllabi**: ${this.syllabiData.length}
- **Departments**: ${this.navigationData.departments.length}
- **Colleges**: ${this.navigationData.colleges.length}
- **Terms**: ${this.navigationData.terms.length}
- **Instructors**: ${this.navigationData.instructors.length}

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

- Generated on: ${formattedDate}
- Source files: ${this.syllabiData.length} PDF/JSON pairs
- Static site with no server-side dependencies
- Built with Node.js

## Usage

Simply open \`index.html\` in any modern web browser to browse the syllabi repository.

## Development

This site was generated using the Node.js static site generator. To regenerate:

\`\`\`bash
npm install
npm run build
\`\`\``;
        
        try {
            await fs.writeFile(path.join(this.outputDir, 'README.md'), readmeContent, 'utf8');
        } catch (error) {
            console.error('Error generating README:', error.message);
            throw error;
        }
    }

    async generate() {
        console.log('Starting static site generation...');
        
        try {
            // Load data
            await this.loadSyllabiData();
            
            // Create output structure
            await this.createOutputDirectory();
            
            // Copy PDF files
            await this.copyPdfFiles();
            
            // Generate assets
            await this.generateCSS();
            await this.generateJS();
            
            // Generate main site
            await this.generateIndexHTML();
            await this.generateReadme();
            
            console.log(`Static site generated successfully in '${this.outputDir}'`);
            console.log(`Total syllabi processed: ${this.syllabiData.length}`);
            console.log(`Open '${this.outputDir}/index.html' in your browser to view the site`);
            
        } catch (error) {
            console.error('Error during site generation:', error.message);
            throw error;
        }
    }
}

async function main() {
    const args = process.argv.slice(2);
    let sourceDir = 'source';
    let outputDir = 'dist';
    
    // Parse command line arguments
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--source' && i + 1 < args.length) {
            sourceDir = args[i + 1];
            i++;
        } else if (args[i] === '--output' && i + 1 < args.length) {
            outputDir = args[i + 1];
            i++;
        }
    }
    
    try {
        const generator = new SyllabiSiteGenerator(sourceDir, outputDir);
        await generator.generate();
    } catch (error) {
        console.error('Failed to generate site:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = SyllabiSiteGenerator;
