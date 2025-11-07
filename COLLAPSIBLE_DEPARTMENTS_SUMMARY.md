# Collapsible Departments Structure Summary

## New Two-Level Collapsible System

### **Level 1: Main Section (College with Departments)**
- **Status**: Collapsible and collapsed by default
- **Behavior**: Click to expand and see college-level statistics
- **Content**: Overview of all colleges with their total missing syllabi counts

### **Level 2: Individual Colleges**
- **Status**: Collapsible and collapsed by default
- **Behavior**: Click to expand and see department-level details
- **Content**: Departments within each college with course listings

## Implementation Details

### **HTML Structure**
```html
<!-- Top Level Section -->
<div class="section-header" onclick="toggleSection('college_with_departments')">
    <h2>Missing by College (with Departments)</h2>
    <div class="section-toggle">
        <span class="toggle-icon">▼</span>
    </div>
</div>

<!-- College Cards (Hidden by default) -->
<div class="section-content" id="content_college_with_departments" style="display: none;">
    <!-- Individual College -->
    <div class="college-header" onclick="toggleCollege('College_of_Arts_and_Sciences')">
        <span class="college-name">College of Arts & Sciences</span>
        <div class="college-toggle">
            <span class="toggle-icon">▶</span>
        </div>
    </div>
    
    <!-- Departments (Hidden by default) -->
    <div class="departments-list" id="departments_College_of_Arts_and_Sciences" style="display: none;">
        <!-- Department items -->
    </div>
</div>
```

### **JavaScript Functions**

#### **Section Toggle (Level 1)**
```javascript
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
```

#### **College Toggle (Level 2)**
```javascript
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
```

### **CSS Styling**

#### **College Header**
```css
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
```

#### **College Toggle Button**
```css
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
```

## User Experience Flow

### **Initial State (All Collapsed)**
1. **Main Section**: "Missing by College (with Departments)" - collapsed
2. **Individual Colleges**: All college headers visible but departments hidden
3. **Visual Indicators**: ▶ arrows showing departments are collapsed

### **Step 1: Expand Main Section**
- User clicks on "Missing by College (with Departments)" header
- Section expands to show all colleges with their statistics
- Each college shows total missing syllabi count
- Export button available for entire section

### **Step 2: Expand Individual College**
- User clicks on specific college header (e.g., "College of Arts & Sciences")
- College expands to show all departments within that college
- Each department shows missing syllabi count and sample courses
- Export buttons available for college and individual departments

### **Visual Feedback**
- **Collapsed**: ▶ arrow pointing right
- **Expanded**: ▼ arrow pointing down
- **Hover Effects**: Smooth transitions and color changes
- **Interactive Elements**: Clear cursor pointers and hover states

## Benefits of New Structure

✅ **Progressive Disclosure**: Information revealed in logical layers
✅ **Reduced Visual Clutter**: Users see only what they need initially
✅ **Better Performance**: Faster initial page load with less DOM rendering
✅ **Improved Navigation**: Clear hierarchy makes information easier to find
✅ **Mobile Friendly**: Collapsible sections work well on small screens
✅ **Export Flexibility**: Users can export at any level (section, college, department)

## Export Functionality

### **Available Export Levels**
1. **Section Level**: All colleges with departments data
2. **College Level**: Specific college data (e.g., "College of Arts & Sciences")
3. **Department Level**: Specific department within a college (e.g., "Computer Science")

### **Export Button Placement**
- **Main Section**: Large export button at top of expanded section
- **College Level**: Download icon (⬇️) next to college name
- **Department Level**: Download icon (⬇️) next to department name

## Responsive Design

### **Desktop Layout**
- Grid layout with multiple colleges visible
- Hover effects and smooth transitions
- Compact toggle buttons

### **Mobile Layout**
- Single-column stacked layout
- Larger touch targets
- Optimized spacing for mobile devices

The new collapsible structure provides a much more organized and user-friendly experience, allowing users to progressively explore the data hierarchy while maintaining clean visual organization and full export functionality at every level.
