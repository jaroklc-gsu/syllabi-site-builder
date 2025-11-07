#!/usr/bin/env node

/**
 * Analysis Generator for Syllabi Documents
 * 
 * This script analyzes syllabus data and generates an HTML page showing
 * breakdowns of syllabi that have not been uploaded yet, organized by
 * all available metadata categories.
 */

const fs = require('fs-extra');
const path = require('path');

class SyllabiAnalysisGenerator {
    constructor(sourceDir = 'source', outputDir = 'dist') {
        this.sourceDir = sourceDir;
        this.outputDir = outputDir;
        this.syllabiData = [];
        this.missingSyllabi = [];
        this.uploadedSyllabi = [];
    }

    async loadSyllabiData() {
        console.log('Loading syllabi data for analysis...');
        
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
                        
                        // Extract CRN from filename
                        const crn = path.parse(jsonFile).name;
                        
                        // Check if corresponding PDF file exists
                        const pdfFile = path.join(yearPath, `${crn}.pdf`);
                        const hasPdf = await fs.pathExists(pdfFile);
                        
                        // Format instructor name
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
                                active: courseData.active !== false
                            }
                        };
                        
                        // Only include active courses
                        if (courseData.active !== false) {
                            this.syllabiData.push(syllabiEntry);
                            
                            if (hasPdf) {
                                this.uploadedSyllabi.push(syllabiEntry);
                            } else {
                                this.missingSyllabi.push(syllabiEntry);
                            }
                        }
                        
                    } catch (error) {
                        console.error(`Error processing ${jsonFile}:`, error.message);
                    }
                }
            }
            
            console.log(`Loaded ${this.syllabiData.length} total syllabi entries`);
            console.log(`Uploaded: ${this.uploadedSyllabi.length} | Missing: ${this.missingSyllabi.length}`);
            
        } catch (error) {
            console.error('Error loading syllabi data:', error.message);
            throw error;
        }
    }

    generateAnalysisData() {
        // Calculate CV statistics
        const distinctInstructors = new Set();
        const distinctInstructorsWithCV = new Set();
        
        for (const syllabus of this.syllabiData) {
            if (syllabus.instructor.id) {
                distinctInstructors.add(syllabus.instructor.id);
                if (syllabus.instructor.hasCv) {
                    distinctInstructorsWithCV.add(syllabus.instructor.id);
                }
            }
        }
        
        const totalInstructors = distinctInstructors.size;
        const instructorsWithCV = distinctInstructorsWithCV.size;
        const instructorsWithoutCV = totalInstructors - instructorsWithCV;
        const cvUploadRate = totalInstructors > 0 ? 
            Math.round((instructorsWithCV / totalInstructors) * 100 * 10) / 10 : 0;
        
        const analysis = {
            summary: {
                total: this.syllabiData.length,
                uploaded: this.uploadedSyllabi.length,
                missing: this.missingSyllabi.length,
                uploadRate: this.syllabiData.length > 0 ? 
                    Math.round((this.uploadedSyllabi.length / this.syllabiData.length) * 100 * 10) / 10 : 0,
                totalInstructors: totalInstructors,
                instructorsWithCV: instructorsWithCV,
                instructorsWithoutCV: instructorsWithoutCV,
                cvUploadRate: cvUploadRate
            },
            byTerm: new Map(),
            byCollege: new Map(),
            byCampus: new Map(),
            bySubject: new Map(),
            // Add name mappings for proper display
            termNames: new Map(),
            collegeNames: new Map(),
            campusNames: new Map(),
            // Per-term statistics
            termStatistics: new Map()
        };
        
        // Calculate per-term statistics
        this.calculateTermStatistics(analysis);
        
        // Group missing syllabi by categories
        for (const syllabus of this.missingSyllabi) {
            // By term
            const termCode = syllabus.course.termCode;
            if (!analysis.byTerm.has(termCode)) {
                analysis.byTerm.set(termCode, []);
                analysis.termNames.set(termCode, syllabus.course.termName);
            }
            analysis.byTerm.get(termCode).push(syllabus);
            
            // By college
            const collegeCode = syllabus.course.collegeCode;
            if (!analysis.byCollege.has(collegeCode)) {
                analysis.byCollege.set(collegeCode, []);
                analysis.collegeNames.set(collegeCode, syllabus.course.collegeName);
            }
            analysis.byCollege.get(collegeCode).push(syllabus);
            
            // By campus
            const campusCode = syllabus.course.campusCode;
            if (!analysis.byCampus.has(campusCode)) {
                analysis.byCampus.set(campusCode, []);
                analysis.campusNames.set(campusCode, syllabus.course.campusName);
            }
            analysis.byCampus.get(campusCode).push(syllabus);
            
            // By subject (only code, no name)
            const subjectCode = syllabus.course.subjectCode;
            if (!analysis.bySubject.has(subjectCode)) {
                analysis.bySubject.set(subjectCode, []);
            }
            analysis.bySubject.get(subjectCode).push(syllabus);
        }
        
        // Add department data as subcategories of colleges
        analysis.byCollegeWithDepartments = new Map();
        analysis.departmentNames = new Map();
        
        for (const syllabus of this.missingSyllabi) {
            const collegeCode = syllabus.course.collegeCode;
            const deptCode = syllabus.course.departmentCode;
            
            if (!analysis.byCollegeWithDepartments.has(collegeCode)) {
                analysis.byCollegeWithDepartments.set(collegeCode, new Map());
            }
            
            const collegeDepts = analysis.byCollegeWithDepartments.get(collegeCode);
            if (!collegeDepts.has(deptCode)) {
                collegeDepts.set(deptCode, []);
                // Store department name mapping
                const deptKey = `${collegeCode}_${deptCode}`;
                analysis.departmentNames.set(deptKey, syllabus.course.departmentName);
            }
            
            collegeDepts.get(deptCode).push(syllabus);
        }
        
        return analysis;
    }

    calculateTermStatistics(analysis) {
        // Group all syllabi by term
        const termsData = new Map();
        
        // First pass: collect all data per term
        for (const syllabus of this.syllabiData) {
            const termCode = syllabus.course.termCode;
            if (!termCode) continue;
            
            if (!termsData.has(termCode)) {
                termsData.set(termCode, {
                    termName: syllabus.course.termName,
                    distinctCRNs: new Set(),
                    distinctCRNsWithSyllabi: new Set(),
                    distinctInstructors: new Set(),
                    distinctInstructorsWithCV: new Set()
                });
            }
            
            const termData = termsData.get(termCode);
            
            // Track distinct CRNs
            termData.distinctCRNs.add(syllabus.crn);
            if (syllabus.hasPdf) {
                termData.distinctCRNsWithSyllabi.add(syllabus.crn);
            }
            
            // Track distinct instructors (only if instructor ID exists)
            if (syllabus.instructor.id) {
                termData.distinctInstructors.add(syllabus.instructor.id);
                if (syllabus.instructor.hasCv) {
                    termData.distinctInstructorsWithCV.add(syllabus.instructor.id);
                }
            }
        }
        
        // Second pass: calculate percentages for each term
        for (const [termCode, termData] of termsData.entries()) {
            const totalCRNs = termData.distinctCRNs.size;
            const crnsWithSyllabi = termData.distinctCRNsWithSyllabi.size;
            const syllabusPercentage = totalCRNs > 0 ? 
                Math.round((crnsWithSyllabi / totalCRNs) * 100 * 10) / 10 : 0;
            
            const totalInstructors = termData.distinctInstructors.size;
            const instructorsWithCV = termData.distinctInstructorsWithCV.size;
            const cvPercentage = totalInstructors > 0 ? 
                Math.round((instructorsWithCV / totalInstructors) * 100 * 10) / 10 : 0;
            
            analysis.termStatistics.set(termCode, {
                termName: termData.termName,
                totalCRNs: totalCRNs,
                crnsWithSyllabi: crnsWithSyllabi,
                syllabusPercentage: syllabusPercentage,
                totalInstructors: totalInstructors,
                instructorsWithCV: instructorsWithCV,
                cvPercentage: cvPercentage
            });
        }
    }

    async generateCSS() {
        const cssContent = `/* GSU Syllabi Analysis - Official GSU Colors and Fonts */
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

/* Term Selector */
.term-selector-container {
    background: var(--gsu-white);
    padding: 1.5rem;
    border-radius: 12px;
    margin-bottom: 2rem;
    box-shadow: 0 4px 12px rgba(0, 57, 166, 0.1);
    border: 1px solid rgba(0, 57, 166, 0.1);
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
}

.term-selector-label {
    font-weight: 600;
    color: var(--gsu-blue);
    font-size: 1rem;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.term-selector {
    padding: 0.75rem 1rem;
    border: 2px solid var(--border-color);
    border-radius: 6px;
    background: var(--gsu-white);
    min-width: 250px;
    font-family: 'Lato', sans-serif;
    font-size: 1rem;
    color: var(--gsu-blue);
    transition: all 0.3s ease;
    cursor: pointer;
}

.term-selector:focus {
    outline: none;
    border-color: var(--gsu-cool-blue);
    box-shadow: 0 0 0 3px rgba(0, 113, 206, 0.1);
}

/* Term Display in Section Headers */
.term-display {
    font-size: 0.85em;
    font-weight: 400;
    color: var(--gsu-cool-gray);
    font-style: italic;
    margin-left: 0.5rem;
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

.summary-section-title {
    font-family: 'Oswald', sans-serif;
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--gsu-blue);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 2px solid var(--gsu-cool-blue);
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

.course-title {
    font-weight: 600;
    color: var(--gsu-cool-blue);
    margin-bottom: 0.25rem;
    font-size: 1rem;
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

.subsection-export-btn:hover {
    background: var(--gsu-dark-blue);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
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

/* Per-Term Statistics Table */
.term-statistics-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 1rem;
    background: var(--gsu-white);
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.term-statistics-table thead {
    background: var(--gsu-cool-blue);
    color: var(--gsu-white);
}

.term-statistics-table th {
    padding: 1rem;
    text-align: left;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-size: 0.9rem;
}

.term-statistics-table td {
    padding: 1rem;
    border-bottom: 1px solid var(--gsu-light-gray);
}

.term-statistics-table tbody tr:hover {
    background: var(--gsu-light-blue);
}

.term-statistics-table tbody tr:last-child td {
    border-bottom: none;
}

.term-name {
    font-weight: 600;
    color: var(--gsu-cool-blue);
}

.stat-number {
    font-family: 'Oswald', sans-serif;
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--gsu-blue);
}

.stat-percentage {
    font-weight: 700;
    color: var(--gsu-red);
    font-size: 1.1rem;
}

.stat-label-small {
    font-size: 0.85rem;
    color: var(--gsu-cool-gray);
    margin-top: 0.25rem;
}

/* Footer */
.footer {
    background: var(--gsu-blue);
    color: var(--gsu-white);
    padding: 3rem 0;
    margin-top: 4rem;
    text-align: center;
}

.footer p {
    margin: 0.5rem 0;
    opacity: 0.9;
}

/* Responsive table */
@media (max-width: 768px) {
    .term-statistics-table {
        display: block;
        overflow-x: auto;
    }
    
    .term-statistics-table thead,
    .term-statistics-table tbody,
    .term-statistics-table th,
    .term-statistics-table td,
    .term-statistics-table tr {
        display: block;
    }
    
    .term-statistics-table thead {
        display: none;
    }
    
    .term-statistics-table tr {
        margin-bottom: 1rem;
        border: 1px solid var(--gsu-light-gray);
        border-radius: 8px;
        padding: 1rem;
        background: var(--gsu-white);
    }
    
    .term-statistics-table td {
        border: none;
        padding: 0.5rem 0;
        text-align: left;
    }
    
    .term-statistics-table td:before {
        content: attr(data-label) ": ";
        font-weight: 600;
        color: var(--gsu-cool-blue);
        display: inline-block;
        min-width: 120px;
    }
    
    .term-selector-container {
        flex-direction: column;
        align-items: stretch;
    }
    
    .term-selector {
        width: 100%;
        min-width: auto;
    }
}`;
        
        await fs.writeFile(path.join(this.outputDir, 'assets', 'analysis-styles.css'), cssContent);
    }

    generateAnalysisHTML(analysisData) {
        // Generate term selector dropdown
        const sortedTerms = Array.from(analysisData.termStatistics.entries())
            .sort(([a], [b]) => a.localeCompare(b));
        
        const termOptions = sortedTerms.map(([termCode, stats]) => 
            `<option value="${termCode}">${stats.termName}</option>`
        ).join('\n');
        
        const termSelectorHTML = `
        <div class="term-selector-container">
            <label for="termSelector" class="term-selector-label">Filter by Term:</label>
            <select id="termSelector" class="term-selector">
                <option value="">All Terms</option>
                ${termOptions}
            </select>
        </div>
        `;
        
        // Generate summary stats with IDs for dynamic updates
        const summaryHTML = `
        <div class="summary-stats">
            <h3 class="summary-section-title">Syllabi Metrics</h3>
            <div class="summary-grid">
                <div class="summary-item">
                    <span class="summary-number" id="summary-total">${analysisData.summary.total}</span>
                    <span class="summary-label">Total Syllabi</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number" id="summary-uploaded">${analysisData.summary.uploaded}</span>
                    <span class="summary-label">Syllabi Uploaded</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number" id="summary-missing">${analysisData.summary.missing}</span>
                    <span class="summary-label">Syllabi Missing</span>
                </div>
                <div class="summary-item summary-rate">
                    <span class="summary-number" id="summary-upload-rate">${analysisData.summary.uploadRate}%</span>
                    <span class="summary-label">Syllabi Upload Rate</span>
                </div>
            </div>
            <h3 class="summary-section-title" style="margin-top: 2rem;">CV Metrics</h3>
            <div class="summary-grid">
                <div class="summary-item">
                    <span class="summary-number" id="summary-total-instructors">${analysisData.summary.totalInstructors}</span>
                    <span class="summary-label">Total Instructors</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number" id="summary-instructors-with-cv">${analysisData.summary.instructorsWithCV}</span>
                    <span class="summary-label">Instructors with CV</span>
                </div>
                <div class="summary-item">
                    <span class="summary-number" id="summary-instructors-without-cv">${analysisData.summary.instructorsWithoutCV}</span>
                    <span class="summary-label">Instructors without CV</span>
                </div>
                <div class="summary-item summary-rate">
                    <span class="summary-number" id="summary-cv-upload-rate">${analysisData.summary.cvUploadRate}%</span>
                    <span class="summary-label">CV Upload Rate</span>
                </div>
            </div>
        </div>
        `;
        
        // Generate category sections
        const generateCategorySection = (title, data, keyName = "name", isCollapsible = true) => {
            if (!data || data.size === 0) {
                return `
                <div class="analysis-section">
                    <div class="section-header">
                        <h2>${title}</h2>
                    </div>
                    <div class="section-content">
                        <div class="no-results">No missing syllabi found for this category.</div>
                    </div>
                </div>
                `;
            }
            
            // Sort by count (descending)
            const sortedData = Array.from(data.entries())
                .sort(([, a], [, b]) => b.length - a.length);
            
            // Calculate total count for this category
            const totalInCategory = sortedData.reduce((sum, [, items]) => sum + items.length, 0);
            
            // Generate main category export button
            const mainExportButton = `
            <div class="export-controls">
                <button class="export-btn" onclick="exportToCSV('${title.replace(/ /g, '_').toLowerCase()}', '${title}')" title="Export all ${title} data to CSV">
                    📊 Export ${title} to CSV
                </button>
            </div>
            `;
            
            const categoryCards = [];
            for (const [key, items] of sortedData) {
                // Get display name from the appropriate name mapping
                let displayName;
                if (title === "Missing by Term") {
                    displayName = analysisData.termNames.get(key) || key;
                } else if (title === "Missing by College") {
                    displayName = analysisData.collegeNames.get(key) || key;
                } else if (title === "Missing by Campus") {
                    displayName = analysisData.campusNames.get(key) || key;
                } else {
                    // For subjects, use the code as is
                    displayName = key;
                }
                
                // Calculate percentage of missing syllabi to total syllabi for this subsection
                let subsectionTotal = 0;
                for (const syllabus of this.syllabiData) {
                    if (title === "Missing by Term") {
                        if (syllabus.course.termCode === (Array.isArray(key) ? key[0] : key)) {
                            subsectionTotal += 1;
                        }
                    } else if (title === "Missing by Department") {
                        if (syllabus.course.departmentCode === (Array.isArray(key) ? key[0] : key)) {
                            subsectionTotal += 1;
                        }
                    } else if (title === "Missing by College") {
                        if (syllabus.course.collegeCode === (Array.isArray(key) ? key[0] : key)) {
                            subsectionTotal += 1;
                        }
                    } else if (title === "Missing by Campus") {
                        if (syllabus.course.campusCode === (Array.isArray(key) ? key[0] : key)) {
                            subsectionTotal += 1;
                        }
                    } else if (title === "Missing by Subject") {
                        if (syllabus.course.subjectCode === key) {
                            subsectionTotal += 1;
                        }
                    }
                }
                
                // Calculate percentage of missing to total for this subsection
                const missingCount = items.length;
                let percentageText;
                if (subsectionTotal > 0) {
                    const subsectionPercentage = Math.round((missingCount / subsectionTotal) * 100 * 10) / 10;
                    percentageText = `(${subsectionPercentage}% of total syllabi)`;
                } else {
                    percentageText = "(0% of total syllabi)";
                }
                
                // Generate subsection export button
                const subsectionExportButton = `
                <div class="subsection-export">
                    <button class="subsection-export-btn" onclick="exportToCSV('${title.replace(/ /g, '_').toLowerCase()}_${displayName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '')}', '${displayName} - ${title}')" title="Download ${displayName} missing syllabi data as CSV">
                        ⬇️
                    </button>
                </div>
                `;
                
                // Get first 10 items for display
                const displayItems = items.slice(0, 10);
                
                categoryCards.push(`
                <div class="category-card">
                    <div class="category-header">
                        <div class="category-info">
                            <div class="category-title-section">
                                <span class="category-name">${displayName}</span>
                                ${subsectionExportButton}
                            </div>
                            <div class="category-stats">
                                <div class="count-row">
                                    <span class="total-count">${subsectionTotal} total syllabi</span>
                                    <span class="missing-count">${missingCount} missing</span>
                                </div>
                                <span class="category-percentage">${percentageText}</span>
                            </div>
                        </div>
                    </div>
                    <div class="category-list">
                        ${displayItems.map(item => `
                        <div class="category-item">
                            <div class="course-title">${item.course.courseTitle}</div>
                            <div class="course-details">
                                ${item.course.subjectCode} ${item.course.courseNumber} - CRN: ${item.crn}
                            </div>
                            <div class="instructor">${item.instructor.fullName}</div>
                        </div>
                        `).join('')}
                        ${items.length > 10 ? `<div class="category-item"><em>... and ${items.length - 10} more</em></div>` : ''}
                    </div>
                </div>
                `);
            }
            
            const sectionId = title.toLowerCase().replace(/ /g, '_').replace(/by_/g, '');
            return `
            <div class="analysis-section">
                <div class="section-header" onclick="toggleSection('${sectionId}')" style="cursor: pointer;">
                    <div class="section-header-content">
                        <h2>${title} <span class="term-display" id="term-display-${sectionId}"></span></h2>
                    </div>
                    <div class="section-toggle">
                        <span class="toggle-icon">▼</span>
                    </div>
                </div>
                <div class="section-content" id="content_${sectionId}" style="display: none;">
                    ${mainExportButton}
                    <div class="category-grid">
                        ${categoryCards.join('')}
                    </div>
                </div>
            </div>
            `;
        };
        
        // Generate college with departments section
        const generateCollegeWithDepartmentsSection = () => {
            if (!analysisData.byCollegeWithDepartments || analysisData.byCollegeWithDepartments.size === 0) {
                return "";
            }
            
            const collegesData = analysisData.byCollegeWithDepartments;
            
            // Calculate total missing syllabi across all colleges
            let totalMissing = 0;
            for (const [, deptData] of collegesData) {
                for (const [, deptItems] of deptData) {
                    totalMissing += deptItems.length;
                }
            }
            
            let sectionHTML = `
            <div class="analysis-section">
                <div class="section-header" onclick="toggleSection('college_with_departments')" style="cursor: pointer;">
                    <div class="section-header-content">
                        <h2>Missing by College (with Departments) <span id="term-display-college-with-depts" class="term-display"></span></h2>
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
            `;
            
            // Sort colleges by total missing syllabi count
            const sortedColleges = Array.from(collegesData.entries())
                .sort(([, a], [, b]) => {
                    const aTotal = Array.from(b.values()).reduce((sum, items) => sum + items.length, 0);
                    const bTotal = Array.from(b.values()).reduce((sum, items) => sum + items.length, 0);
                    return bTotal - aTotal;
                });
            
            for (const [collegeCode, departments] of sortedColleges) {
                const collegeName = analysisData.collegeNames.get(collegeCode) || collegeCode;
                const collegeTotal = Array.from(departments.values()).reduce((sum, items) => sum + items.length, 0);
                const collegeId = collegeName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '');
                
                sectionHTML += `
                <div class="college-card">
                    <div class="college-header" onclick="toggleCollege('${collegeId}')" style="cursor: pointer;">
                        <div class="college-info">
                            <div class="college-title-section">
                                <span class="college-name">${collegeName}</span>
                                <div class="college-export">
                                    <button class="college-export-btn" onclick="exportToCSV('missing_by_college_${collegeId}', '${collegeName} - Missing by College')" title="Download ${collegeName} missing syllabi data as CSV">
                                        ⬇️
                                    </button>
                                </div>
                            </div>
                            <div class="college-stats">
                                <div class="count-row">
                                    <span class="total-count">${collegeTotal} missing syllabi</span>
                                </div>
                            </div>
                        </div>
                        <div class="college-toggle">
                            <span class="toggle-icon">▶</span>
                        </div>
                    </div>
                    <div class="departments-list" id="departments_${collegeId}" style="display: none;">
                `;
                
                // Sort departments by missing syllabi count
                const sortedDepartments = Array.from(departments.entries())
                    .sort(([, a], [, b]) => b.length - a.length);
                
                for (const [deptCode, deptItems] of sortedDepartments) {
                    const deptKey = `${collegeCode}_${deptCode}`;
                    const deptName = analysisData.departmentNames.get(deptKey) || deptCode;
                    const deptMissing = deptItems.length;
                    
                    sectionHTML += `
                    <div class="department-item">
                        <div class="department-header">
                            <div class="department-info">
                                <div class="department-title-section">
                                    <span class="department-name">${deptName}</span>
                                    <div class="department-export">
                                        <button class="college-export-btn" onclick="exportToCSV('missing_by_college_${collegeId}_department_${deptName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '')}', '${collegeName} - ${deptName} - Missing by College Department')" title="Download ${deptName} department missing syllabi data as CSV">
                                            ⬇️
                                        </button>
                                    </div>
                                </div>
                                <div class="department-stats">
                                    <span class="missing-count">${deptMissing} missing syllabi</span>
                                </div>
                            </div>
                        </div>
                        <div class="department-courses">
                            ${deptItems.slice(0, 5).map(item => `
                            <div class="course-item">
                                <div class="course-title">${item.course.courseTitle}</div>
                                <div class="course-details">
                                    ${item.course.subjectCode} ${item.course.courseNumber} - CRN: ${item.crn}
                                </div>
                                <div class="instructor">${item.instructor.fullName}</div>
                            </div>
                            `).join('')}
                            ${deptItems.length > 5 ? `<div class="course-item"><em>... and ${deptItems.length - 5} more</em></div>` : ''}
                        </div>
                    </div>
                    `;
                }
                
                sectionHTML += `
                    </div>
                </div>
                `;
            }
            
            sectionHTML += `
                    </div>
                </div>
            </div>
            `;
            
            return sectionHTML;
        };
        
        // Generate per-term statistics section
        const generateTermStatisticsSection = () => {
            if (!analysisData.termStatistics || analysisData.termStatistics.size === 0) {
                return "";
            }
            
            // Sort terms by term code (chronologically)
            const sortedTerms = Array.from(analysisData.termStatistics.entries())
                .sort(([a], [b]) => a.localeCompare(b));
            
            let tableRows = '';
            for (const [termCode, stats] of sortedTerms) {
                tableRows += `
                <tr>
                    <td class="term-name">${stats.termName}</td>
                    <td>
                        <div class="stat-number">${stats.crnsWithSyllabi} / ${stats.totalCRNs}</div>
                        <div class="stat-label-small">Syllabi uploaded</div>
                    </td>
                    <td>
                        <div class="stat-percentage">${stats.syllabusPercentage}%</div>
                    </td>
                    <td>
                        <div class="stat-number">${stats.instructorsWithCV} / ${stats.totalInstructors}</div>
                        <div class="stat-label-small">Instructors with CV</div>
                    </td>
                    <td>
                        <div class="stat-percentage">${stats.cvPercentage}%</div>
                    </td>
                </tr>
                `;
            }
            
            return `
            <div class="analysis-section">
                <div class="section-header">
                    <div class="section-header-content">
                        <h2>Per-Term Statistics</h2>
                        <p style="margin-top: 0.5rem; color: var(--gsu-cool-gray); font-size: 0.95rem;">
                            Syllabus percentages are based on distinct CRNs per term. CV percentages are based on distinct instructors per term.
                        </p>
                    </div>
                </div>
                <div class="section-content">
                    <table class="term-statistics-table">
                        <thead>
                            <tr>
                                <th>Term</th>
                                <th>Syllabi Uploaded</th>
                                <th>Syllabi %</th>
                                <th>Instructors with CV</th>
                                <th>CV %</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                </div>
            </div>
            `;
        };
        
        // Prepare all export data for JavaScript
        const allExportData = {
            missing_by_term: [],
            missing_by_college: [],
            missing_by_campus: [],
            missing_by_subject: []
        };
        
        // Populate export data for each category
        for (const syllabus of this.missingSyllabi) {
            // By term
            allExportData.missing_by_term.push({
                category: syllabus.course.termName,
                course_title: syllabus.course.courseTitle,
                subject_code: syllabus.course.subjectCode,
                course_number: syllabus.course.courseNumber,
                crn: syllabus.crn,
                instructor: syllabus.instructor.fullName,
                department: syllabus.course.departmentName,
                college: syllabus.course.collegeName,
                term: syllabus.course.termName,
                campus: syllabus.course.campusName
            });
            
            // By college
            allExportData.missing_by_college.push({
                category: syllabus.course.collegeName,
                course_title: syllabus.course.courseTitle,
                subject_code: syllabus.course.subjectCode,
                course_number: syllabus.course.courseNumber,
                crn: syllabus.crn,
                instructor: syllabus.instructor.fullName,
                department: syllabus.course.departmentName,
                college: syllabus.course.collegeName,
                term: syllabus.course.termName,
                campus: syllabus.course.campusName
            });
            
            // By campus
            allExportData.missing_by_campus.push({
                category: syllabus.course.campusName,
                course_title: syllabus.course.courseTitle,
                subject_code: syllabus.course.subjectCode,
                course_number: syllabus.course.courseNumber,
                crn: syllabus.crn,
                instructor: syllabus.instructor.fullName,
                department: syllabus.course.departmentName,
                college: syllabus.course.collegeName,
                term: syllabus.course.termName,
                campus: syllabus.course.campusName
            });
            
            // By subject
            allExportData.missing_by_subject.push({
                category: syllabus.course.subjectCode,
                course_title: syllabus.course.courseTitle,
                subject_code: syllabus.course.subjectCode,
                course_number: syllabus.course.courseNumber,
                crn: syllabus.crn,
                instructor: syllabus.instructor.fullName,
                department: syllabus.course.departmentName,
                college: syllabus.course.collegeName,
                term: syllabus.course.termName,
                campus: syllabus.course.campusName
            });
        }
        
        // Add granular subsection data for individual exports
        const categoryKeys = ['byTerm', 'byCollege', 'byCampus', 'bySubject'];
        for (const title of categoryKeys) {
            if (analysisData[title]) {
                const data = analysisData[title];
                const sortedData = Array.from(data.entries())
                    .sort(([, a], [, b]) => b.length - a.length);
                
                for (const [key, items] of sortedData) {
                    let displayName;
                    if (title === "byTerm") {
                        displayName = analysisData.termNames.get(key) || key;
                    } else if (title === "byCollege") {
                        displayName = analysisData.collegeNames.get(key) || key;
                    } else if (title === "byCampus") {
                        displayName = analysisData.campusNames.get(key) || key;
                    } else {
                        displayName = key;
                    }
                    
                    // Create safe key for JavaScript that matches the onclick calls
                    const safeKey = `missing_${title.replace(/^by/, '').replace(/ /g, '_')}_${displayName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '')}`;
                    
                    allExportData[safeKey] = [];
                    for (const item of items) {
                        allExportData[safeKey].push({
                            category: displayName,
                            course_title: item.course.courseTitle,
                            subject_code: item.course.subjectCode,
                            course_number: item.course.courseNumber,
                            crn: item.crn,
                            instructor: item.instructor.fullName,
                            department: item.course.departmentName,
                            college: item.course.collegeName,
                            term: item.course.termName,
                            campus: item.course.campusName
                        });
                    }
                }
            }
        }
        
        // Add college with departments data for nested export structure
        if (analysisData.byCollegeWithDepartments) {
            for (const [collegeCode, departments] of analysisData.byCollegeWithDepartments) {
                const collegeName = analysisData.collegeNames.get(collegeCode) || collegeCode;
                for (const [deptCode, items] of departments) {
                    const deptKey = `${collegeCode}_${deptCode}`;
                    const deptName = analysisData.departmentNames.get(deptKey) || deptCode;
                    
                    // Create safe key for JavaScript
                    const safeKey = `missing_by_college_${collegeName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '')}_department_${deptName.replace(/ /g, '_').replace(/,/g, '').replace(/&/g, 'and').replace(/\(/g, '').replace(/\)/g, '')}`;
                    
                    allExportData[safeKey] = [];
                    for (const item of items) {
                        allExportData[safeKey].push({
                            category: `${collegeName} - ${deptName}`,
                            course_title: item.course.courseTitle,
                            subject_code: item.course.subjectCode,
                            course_number: item.course.courseNumber,
                            crn: item.crn,
                            instructor: item.instructor.fullName,
                            department: item.course.departmentName,
                            college: item.course.collegeName,
                            term: item.course.termName,
                            campus: item.course.campusName
                        });
                    }
                }
            }
        }
        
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
        ${termSelectorHTML}
        ${summaryHTML}
        
        ${generateTermStatisticsSection()}
        
        ${generateCategorySection("Missing by Term", analysisData.byTerm)}
        ${generateCollegeWithDepartmentsSection()}
        ${generateCategorySection("Missing by College", analysisData.byCollege)}
        ${generateCategorySection("Missing by Campus", analysisData.byCampus)}
        ${generateCategorySection("Missing by Subject", analysisData.bySubject)}
    </main>
    
    <footer class="footer">
        <div class="container">
            <p>&copy; ${currentDate.getFullYear()} Georgia State University. All rights reserved.</p>
            <p>Analysis generated on ${formattedDate}</p>
        </div>
    </footer>
    
    <script>
        // Embed full syllabi data for filtering
        const allSyllabiData = ${JSON.stringify(this.syllabiData.map(s => ({
            crn: s.crn,
            hasPdf: s.hasPdf,
            instructor: {
                id: s.instructor.id,
                hasCv: s.instructor.hasCv,
                fullName: s.instructor.fullName
            },
            course: {
                termCode: s.course.termCode,
                termName: s.course.termName,
                collegeCode: s.course.collegeCode,
                campusCode: s.course.campusCode,
                subjectCode: s.course.subjectCode,
                courseTitle: s.course.courseTitle,
                courseNumber: s.course.courseNumber
            }
        })), null, 2)};
        
        // Embed full analysis data for filtering (convert Maps to arrays for JSON)
        const fullAnalysisData = ${JSON.stringify({
            byCollege: Array.from(analysisData.byCollege.entries()),
            byCampus: Array.from(analysisData.byCampus.entries()),
            bySubject: Array.from(analysisData.bySubject.entries()),
            byCollegeWithDepartments: Array.from(analysisData.byCollegeWithDepartments.entries()).map(([collegeCode, depts]) => [
                collegeCode,
                Array.from(depts.entries())
            ]),
            collegeNames: Array.from(analysisData.collegeNames.entries()),
            campusNames: Array.from(analysisData.campusNames.entries()),
            departmentNames: Array.from(analysisData.departmentNames.entries())
        }, null, 2)};
        
        // Get term name from term code
        function getTermName(termCode) {
            if (!termCode) return '';
            const termSelect = document.getElementById('termSelector');
            if (termSelect) {
                const option = termSelect.querySelector(\`option[value="\${termCode}"]\`);
                if (option) return option.textContent;
            }
            return termCode;
        }
        
        // Update term display in section headers
        function updateTermDisplays(termCode) {
            const termName = termCode ? getTermName(termCode) : '';
            const termDisplayText = termCode ? \`(Term: \${termName})\` : '(All Terms)';
            
            // Update all term display elements
            const termDisplays = document.querySelectorAll('.term-display');
            termDisplays.forEach(el => {
                el.textContent = termDisplayText;
            });
        }
        
        // Filter sections by term
        function filterSectionsByTerm(termCode) {
            // Filter category cards based on term (Missing by College, Missing by Campus, Missing by Subject)
            const categoryCards = document.querySelectorAll('.category-card');
            categoryCards.forEach(card => {
                const items = card.querySelectorAll('.category-item');
                let visibleCount = 0;
                let totalCount = 0;
                
                items.forEach(item => {
                    // Find the corresponding data item to check term
                    const crnMatch = item.textContent.match(/CRN: (\\d+)/);
                    if (crnMatch) {
                        const crn = crnMatch[1];
                        const syllabus = allSyllabiData.find(s => s.crn === crn);
                        if (syllabus) {
                            totalCount++;
                            if (termCode) {
                                if (syllabus.course.termCode === termCode) {
                                    item.style.display = '';
                                    visibleCount++;
                                } else {
                                    item.style.display = 'none';
                                }
                            } else {
                                item.style.display = '';
                                visibleCount++;
                            }
                        }
                    }
                });
                
                // Update counts in the card header
                const missingCountEl = card.querySelector('.missing-count');
                const totalCountEl = card.querySelector('.total-count');
                if (missingCountEl && totalCountEl) {
                    if (termCode) {
                        // Recalculate counts for filtered term
                        const categoryName = card.querySelector('.category-name')?.textContent || '';
                        let filteredTotal = 0;
                        let filteredMissing = visibleCount;
                        
                        // Find matching category and calculate totals from allSyllabiData
                        const sectionTitle = card.closest('.analysis-section')?.querySelector('h2')?.textContent || '';
                        if (sectionTitle.includes('College')) {
                            // Find college code by name
                            const collegeMatch = fullAnalysisData.collegeNames.find(([, name]) => name === categoryName);
                            if (collegeMatch) {
                                const [collegeCode] = collegeMatch;
                                // Calculate total from all syllabi data
                                if (termCode) {
                                    filteredTotal = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode && s.course.termCode === termCode
                                    ).length;
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode && 
                                        s.course.termCode === termCode && 
                                        !s.hasPdf
                                    ).length;
                                } else {
                                    filteredTotal = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode
                                    ).length;
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode && !s.hasPdf
                                    ).length;
                                }
                            }
                        } else if (sectionTitle.includes('Campus')) {
                            const campusMatch = fullAnalysisData.campusNames.find(([, name]) => name === categoryName);
                            if (campusMatch) {
                                const [campusCode] = campusMatch;
                                if (termCode) {
                                    filteredTotal = allSyllabiData.filter(s => 
                                        s.course.campusCode === campusCode && s.course.termCode === termCode
                                    ).length;
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.campusCode === campusCode && 
                                        s.course.termCode === termCode && 
                                        !s.hasPdf
                                    ).length;
                                } else {
                                    filteredTotal = allSyllabiData.filter(s => 
                                        s.course.campusCode === campusCode
                                    ).length;
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.campusCode === campusCode && !s.hasPdf
                                    ).length;
                                }
                            }
                        } else if (sectionTitle.includes('Subject')) {
                            if (termCode) {
                                filteredTotal = allSyllabiData.filter(s => 
                                    s.course.subjectCode === categoryName && s.course.termCode === termCode
                                ).length;
                                filteredMissing = allSyllabiData.filter(s => 
                                    s.course.subjectCode === categoryName && 
                                    s.course.termCode === termCode && 
                                    !s.hasPdf
                                ).length;
                            } else {
                                filteredTotal = allSyllabiData.filter(s => 
                                    s.course.subjectCode === categoryName
                                ).length;
                                filteredMissing = allSyllabiData.filter(s => 
                                    s.course.subjectCode === categoryName && !s.hasPdf
                                ).length;
                            }
                        }
                        
                        if (filteredTotal > 0) {
                            totalCountEl.textContent = \`\${filteredTotal} total syllabi\`;
                            missingCountEl.textContent = \`\${filteredMissing} missing\`;
                            const percentage = Math.round((filteredMissing / filteredTotal) * 100 * 10) / 10;
                            const percentageEl = card.querySelector('.category-percentage');
                            if (percentageEl) {
                                percentageEl.textContent = \`(\${percentage}% of total syllabi)\`;
                            }
                        }
                    } else {
                        // Reset to original counts when showing all terms
                        // This would require storing original counts, but for now we'll leave it
                    }
                }
                
                // Hide/show the card based on whether it has visible items
                if (visibleCount === 0 && totalCount > 0) {
                    card.style.display = 'none';
                } else {
                    card.style.display = '';
                }
            });
            
            // Filter college with departments section
            const collegeCards = document.querySelectorAll('.college-card');
            collegeCards.forEach(collegeCard => {
                const collegeNameEl = collegeCard.querySelector('.college-name');
                const collegeName = collegeNameEl?.textContent || '';
                const deptItems = collegeCard.querySelectorAll('.department-item');
                let collegeHasVisibleItems = false;
                let collegeTotalVisible = 0;
                
                deptItems.forEach(deptItem => {
                    const deptNameEl = deptItem.querySelector('.department-name');
                    const deptName = deptNameEl?.textContent || '';
                    const courseItems = deptItem.querySelectorAll('.course-item');
                    let deptHasVisibleItems = false;
                    let deptVisibleCount = 0;
                    
                    courseItems.forEach(courseItem => {
                        const crnMatch = courseItem.textContent.match(/CRN: (\\d+)/);
                        if (crnMatch) {
                            const crn = crnMatch[1];
                            const syllabus = allSyllabiData.find(s => s.crn === crn);
                            if (syllabus) {
                                if (termCode) {
                                    if (syllabus.course.termCode === termCode) {
                                        courseItem.style.display = '';
                                        deptHasVisibleItems = true;
                                        collegeHasVisibleItems = true;
                                        deptVisibleCount++;
                                        collegeTotalVisible++;
                                    } else {
                                        courseItem.style.display = 'none';
                                    }
                                } else {
                                    courseItem.style.display = '';
                                    deptHasVisibleItems = true;
                                    collegeHasVisibleItems = true;
                                    deptVisibleCount++;
                                    collegeTotalVisible++;
                                }
                            }
                        }
                    });
                    
                    // Update department count
                    const deptMissingEl = deptItem.querySelector('.missing-count');
                    if (deptMissingEl) {
                        // Find department data and recalculate from allSyllabiData
                        const collegeMatch = fullAnalysisData.collegeNames.find(([, name]) => name === collegeName);
                        if (collegeMatch) {
                            const [collegeCode] = collegeMatch;
                            // Find department code by name
                            let deptCode = null;
                            for (const [key, name] of fullAnalysisData.departmentNames) {
                                if (name === deptName && key.startsWith(collegeCode + '_')) {
                                    deptCode = key.split('_')[1];
                                    break;
                                }
                            }
                            
                            if (deptCode) {
                                let filteredMissing;
                                if (termCode) {
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode && 
                                        s.course.departmentCode === deptCode &&
                                        s.course.termCode === termCode && 
                                        !s.hasPdf
                                    ).length;
                                } else {
                                    filteredMissing = allSyllabiData.filter(s => 
                                        s.course.collegeCode === collegeCode && 
                                        s.course.departmentCode === deptCode &&
                                        !s.hasPdf
                                    ).length;
                                }
                                deptMissingEl.textContent = \`\${filteredMissing} missing syllabi\`;
                            }
                        }
                    }
                    
                    // Hide department if no visible items
                    if (!deptHasVisibleItems && courseItems.length > 0) {
                        deptItem.style.display = 'none';
                    } else {
                        deptItem.style.display = '';
                    }
                });
                
                // Update college total count
                const collegeTotalEl = collegeCard.querySelector('.total-count');
                if (collegeTotalEl) {
                    // Recalculate from allSyllabiData
                    const collegeMatch = fullAnalysisData.collegeNames.find(([, name]) => name === collegeName);
                    if (collegeMatch) {
                        const [collegeCode] = collegeMatch;
                        let filteredMissing;
                        if (termCode) {
                            filteredMissing = allSyllabiData.filter(s => 
                                s.course.collegeCode === collegeCode && 
                                s.course.termCode === termCode && 
                                !s.hasPdf
                            ).length;
                        } else {
                            filteredMissing = allSyllabiData.filter(s => 
                                s.course.collegeCode === collegeCode && 
                                !s.hasPdf
                            ).length;
                        }
                        collegeTotalEl.textContent = \`\${filteredMissing} missing syllabi\`;
                    }
                }
                
                // Hide college if no visible items
                if (!collegeHasVisibleItems && deptItems.length > 0) {
                    collegeCard.style.display = 'none';
                } else {
                    collegeCard.style.display = '';
                }
            });
        }
        
        // Update summary stats based on selected term
        function updateSummaryStats(termCode) {
            let filteredData = allSyllabiData;
            
            if (termCode) {
                filteredData = allSyllabiData.filter(s => s.course.termCode === termCode);
            }
            
            // Calculate syllabi metrics
            const total = filteredData.length;
            const uploaded = filteredData.filter(s => s.hasPdf).length;
            const missing = total - uploaded;
            const uploadRate = total > 0 ? Math.round((uploaded / total) * 100 * 10) / 10 : 0;
            
            // Calculate CV metrics (distinct instructors)
            const distinctInstructors = new Set();
            const distinctInstructorsWithCV = new Set();
            
            for (const syllabus of filteredData) {
                if (syllabus.instructor.id) {
                    distinctInstructors.add(syllabus.instructor.id);
                    if (syllabus.instructor.hasCv) {
                        distinctInstructorsWithCV.add(syllabus.instructor.id);
                    }
                }
            }
            
            const totalInstructors = distinctInstructors.size;
            const instructorsWithCV = distinctInstructorsWithCV.size;
            const instructorsWithoutCV = totalInstructors - instructorsWithCV;
            const cvUploadRate = totalInstructors > 0 ? 
                Math.round((instructorsWithCV / totalInstructors) * 100 * 10) / 10 : 0;
            
            // Update DOM elements - Syllabi metrics
            document.getElementById('summary-total').textContent = total;
            document.getElementById('summary-uploaded').textContent = uploaded;
            document.getElementById('summary-missing').textContent = missing;
            document.getElementById('summary-upload-rate').textContent = uploadRate + '%';
            
            // Update DOM elements - CV metrics
            document.getElementById('summary-total-instructors').textContent = totalInstructors;
            document.getElementById('summary-instructors-with-cv').textContent = instructorsWithCV;
            document.getElementById('summary-instructors-without-cv').textContent = instructorsWithoutCV;
            document.getElementById('summary-cv-upload-rate').textContent = cvUploadRate + '%';
            
            // Update term displays and filter sections
            updateTermDisplays(termCode);
            filterSectionsByTerm(termCode);
        }
        
        // Initialize term selector
        document.addEventListener('DOMContentLoaded', function() {
            const termSelector = document.getElementById('termSelector');
            if (termSelector) {
                // Initialize with empty term (all terms)
                updateSummaryStats('');
                
                termSelector.addEventListener('change', function() {
                    updateSummaryStats(this.value);
                });
            }
        });
        
        // Toggle section visibility
        function toggleSection(sectionId) {
            const content = document.getElementById('content_' + sectionId);
            const toggleIcon = content.previousElementSibling.querySelector('.toggle-icon');
            
            if (content.style.display === 'none') {
                content.style.display = 'block';
                toggleIcon.textContent = '▼';
            } else {
                content.style.display = 'none';
                toggleIcon.textContent = '▶';
            }
        }
        
        // Toggle college departments visibility
        function toggleCollege(collegeId) {
            const departments = document.getElementById('departments_' + collegeId);
            const toggleIcon = departments.previousElementSibling.querySelector('.toggle-icon');
            
            if (departments.style.display === 'none') {
                departments.style.display = 'block';
                toggleIcon.textContent = '▼';
            } else {
                departments.style.display = 'none';
                toggleIcon.textContent = '▶';
            }
        }
        
        // Export data stored globally
        const exportData = ${JSON.stringify(allExportData, null, 2)};
        
        // Export functionality
        function exportToCSV(categoryKey, categoryName) {
            const data = exportData[categoryKey];
            if (!data || data.length === 0) {
                alert('No data to export for this category.');
                return;
            }
            
            // Create CSV content
            const headers = [
                'Category', 'Course Title', 'Subject Code', 'Course Number', 'CRN', 
                'Instructor', 'Department', 'College', 'Term', 'Campus'
            ];
            
            const csvContent = [
                headers.join(','),
                ...data.map(row => [
                    \`"\${row.category}"\`,
                    \`"\${row.course_title}"\`,
                    \`"\${row.subject_code}"\`,
                    \`"\${row.course_number}"\`,
                    \`"\${row.crn}"\`,
                    \`"\${row.instructor}"\`,
                    \`"\${row.department}"\`,
                    \`"\${row.college}"\`,
                    \`"\${row.term}"\`,
                    \`"\${row.campus}"\`
                ].join(','))
            ].join('\\n');
            
            // Create and download file
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', \`gsu_missing_syllabi_\${categoryKey}_\${new Date().toISOString().split('T')[0]}.csv\`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Show success message
            showExportSuccess(categoryName);
        }
        
        // Add success message for exports
        function showExportSuccess(categoryName) {
            const message = document.createElement('div');
            message.className = 'export-success';
            message.textContent = \`\${categoryName} data exported successfully!\`;
            message.style.cssText = \`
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
            \`;
            
            document.body.appendChild(message);
            
            setTimeout(() => {
                message.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {
                    document.body.removeChild(message);
                }, 300);
            }, 3000);
        }
        
        // Add CSS animations
        const style = document.createElement('style');
        style.textContent = \`
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        \`;
        document.head.appendChild(style);
    </script>
</body>
</html>`;
        
        return htmlContent;
    }

    async generate() {
        console.log('Starting syllabi analysis generation...');
        
        // Load data
        await this.loadSyllabiData();
        
        // Create output directory if it doesn't exist
        await fs.ensureDir(this.outputDir);
        await fs.ensureDir(path.join(this.outputDir, 'assets'));
        
        // Generate analysis data
        const analysisData = this.generateAnalysisData();
        
        // Generate assets
        await this.generateCSS();
        
        // Generate analysis page
        const htmlContent = this.generateAnalysisHTML(analysisData);
        await fs.writeFile(path.join(this.outputDir, 'analysis.html'), htmlContent, 'utf8');
        
        console.log(`Analysis page generated successfully in '${this.outputDir}/analysis.html'`);
        console.log(`Analysis Summary:`);
        console.log(`  - Total syllabi: ${analysisData.summary.total}`);
        console.log(`  - Uploaded: ${analysisData.summary.uploaded}`);
        console.log(`  - Missing: ${analysisData.summary.missing}`);
        console.log(`  - Upload rate: ${analysisData.summary.uploadRate}%`);
        
        // Count categories
        const termCount = analysisData.byTerm.size;
        const collegeCount = analysisData.byCollege.size;
        const campusCount = analysisData.byCampus.size;
        const subjectCount = analysisData.bySubject.size;
        
        console.log(`  - Categories analyzed: ${termCount} terms, ${collegeCount} colleges, ${campusCount} campuses, ${subjectCount} subjects`);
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
        } else if (args[i] === '--help' || args[i] === '-h') {
            console.log('Usage: node analysis_generator.js [options]');
            console.log('');
            console.log('Options:');
            console.log('  --source <dir>    Source directory containing syllabi files (default: source)');
            console.log('  --output <dir>    Output directory for generated analysis (default: dist)');
            console.log('  --help, -h        Show this help message');
            console.log('');
            console.log('Example:');
            console.log('  node analysis_generator.js --source data --output public');
            return;
        }
    }
    
    try {
        const generator = new SyllabiAnalysisGenerator(sourceDir, outputDir);
        await generator.generate();
    } catch (error) {
        console.error('Error generating analysis:', error.message);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    main();
}

module.exports = SyllabiAnalysisGenerator;
