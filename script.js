class SchedulingSystem {
    constructor() {
        this.users = [];
        this.schedule = {};
        this.userBlocks = {}; // New blocking system: {userId: {day: [timeSlots]}}
        this.lanes = ['Station 1', 'Station 2', 'Station 3', 'Lobby'];
        this.days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
        this.currentDayIndex = 0;
        this.currentView = 'station'; // 'station' or 'user'
        this.selectedCells = new Set();
        this.isDragging = false;
        this.timeSlots = this.generateTimeSlots();
        this.init();
    }

    generateTimeSlots() {
        const slots = [];
        const start = new Date('2024-01-01 08:50');
        const end = new Date('2024-01-01 17:30');

        while (start <= end) {
            slots.push(start.toTimeString().slice(0, 5));
            start.setMinutes(start.getMinutes() + 10);
        }
        return slots;
    }

    init() {
        this.bindEvents();
        this.renderUsers();
        this.renderSchedule();
        this.loadSampleData();
    }

    bindEvents() {
        document.getElementById('addUser').addEventListener('click', () => this.showAddUserModal());
        document.getElementById('generateSchedule').addEventListener('click', () => this.generateSchedule());
        document.getElementById('exportSchedule').addEventListener('click', () => this.exportSchedule());
        document.getElementById('importSchedule').addEventListener('click', () => this.importSchedule());
        document.getElementById('importFile').addEventListener('change', (e) => this.handleImportFile(e));
        document.getElementById('prevDay').addEventListener('click', () => this.changeDay(-1));
        document.getElementById('nextDay').addEventListener('click', () => this.changeDay(1));
        document.getElementById('stationView').addEventListener('click', () => this.switchView('station'));
        document.getElementById('userView').addEventListener('click', () => this.switchView('user'));
        
        // Keyboard events
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
        
        // Mouse events for selection
        document.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        document.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        document.addEventListener('mouseup', () => this.handleMouseUp());
    }

    showAddUserModal() {
        const name = prompt('Enter user name:');
        if (!name) return;

        const lunchStart = prompt('Lunch start time (HH:MM):', '12:00');
        const lunchEnd = prompt('Lunch end time (HH:MM):', '13:00');

        if (name && lunchStart && lunchEnd) {
            this.addUser(name, lunchStart, lunchEnd);
        }
    }

    addUser(name, lunchStart, lunchEnd) {
        const user = {
            id: Date.now(),
            name,
            lunchStart,
            lunchEnd,
            blocks: {}
        };

        this.users.push(user);
        this.renderUsers();
    }

    importSchedule() {
        document.getElementById('importFile').click();
    }

    handleImportFile(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                if (data.users && data.schedule) {
                    this.users = data.users;
                    this.schedule = data.schedule;
                    
                    // Import userBlocks if available
                    if (data.userBlocks) {
                        this.userBlocks = data.userBlocks;
                    }
                    
                    this.renderUsers();
                    this.renderSchedule();
                    alert('Schedule imported successfully!');
                } else {
                    alert('Invalid schedule file format!');
                }
            } catch (error) {
                alert('Error reading schedule file!');
            }
        };
        reader.readAsText(file);
        
        // Reset file input
        event.target.value = '';
    }

    isUserBlocked(user, day, time) {
        // Check lunch time
        if (time >= user.lunchStart && time < user.lunchEnd) {
            return 'lunch';
        }

        // Check new block system
        if (this.userBlocks[user.id] && this.userBlocks[user.id][day]) {
            if (this.userBlocks[user.id][day].includes(time)) {
                return 'blocked';
            }
        }

        return false;
    }

    generateSchedule() {
        this.schedule = {};

        // Initialize schedule structure
        this.days.forEach(day => {
            this.schedule[day] = {};
            this.timeSlots.forEach(time => {
                this.schedule[day][time] = {
                    'Station 1': null,
                    'Station 2': null,
                    'Station 3': null,
                    'Lobby': null
                };
            });
        });

        // Improved rotation algorithm with constraints
        let userIndex = 0;

        this.days.forEach(day => {
            this.timeSlots.forEach(time => {
                const usedUsers = new Set(); // Track users already assigned in this time slot
                
                this.lanes.forEach(lane => {
                    let attempts = 0;
                    let assigned = false;

                    while (!assigned && attempts < this.users.length) {
                        const user = this.users[userIndex % this.users.length];
                        const blockStatus = this.isUserBlocked(user, day, time);

                        // Check if user is available and not already assigned in this time slot
                        if (!blockStatus && !usedUsers.has(user.id)) {
                            this.schedule[day][time][lane] = {
                                user: user.name,
                                userId: user.id
                            };
                            usedUsers.add(user.id);
                            assigned = true;
                        }

                        userIndex++;
                        attempts++;
                    }

                    // If no user could be assigned, leave it unassigned
                    if (!assigned) {
                        this.schedule[day][time][lane] = null;
                    }
                });
            });
        });

        this.renderSchedule();
        alert('Schedule generated successfully!');
    }

    renderUsers() {
        const container = document.getElementById('usersList');
        container.innerHTML = '';

        this.users.forEach((user, index) => {
            const div = document.createElement('div');
            div.className = 'user-item';
            div.style.borderLeftColor = this.getUserColor(index);

            // Count blocks in new system
            let totalBlocks = 0;
            if (this.userBlocks[user.id]) {
                Object.values(this.userBlocks[user.id]).forEach(dayBlocks => {
                    totalBlocks += dayBlocks.length;
                });
            }

            const blocksText = totalBlocks > 0 ? `Blocks: ${totalBlocks} slots` : 'No blocks';

            div.innerHTML = `
                <h4>${index + 1}. ${user.name}</h4>
                <small>Lunch: <span class="lunch-time" data-user-id="${user.id}">${user.lunchStart} - ${user.lunchEnd}</span></small><br>
                <small>${blocksText}</small><br>
                <small style="color: #007bff;">Hotkey: ${index + 1}</small>
            `;
            
            // Add click event for lunch time modification
            const lunchTimeSpan = div.querySelector('.lunch-time');
            lunchTimeSpan.style.cursor = 'pointer';
            lunchTimeSpan.style.textDecoration = 'underline';
            lunchTimeSpan.addEventListener('click', () => this.editLunchTime(user));
            
            container.appendChild(div);
        });
    }

    editLunchTime(user) {
        const newLunchStart = prompt('Enter new lunch start time (HH:MM):', user.lunchStart);
        if (!newLunchStart) return;
        
        const newLunchEnd = prompt('Enter new lunch end time (HH:MM):', user.lunchEnd);
        if (!newLunchEnd) return;
        
        // Validate time format
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(newLunchStart) || !timeRegex.test(newLunchEnd)) {
            alert('Invalid time format. Please use HH:MM format.');
            return;
        }
        
        user.lunchStart = newLunchStart;
        user.lunchEnd = newLunchEnd;
        
        this.renderUsers();
        this.renderSchedule(); // Re-render to update any lunch conflicts
        alert('Lunch time updated successfully!');
    }

    getUserColor(index) {
        const colors = [
            '#1976d2', '#7b1fa2', '#388e3c', '#f57c00', '#c2185b',
            '#00796b', '#689f38', '#fbc02d', '#3f51b5', '#616161'
        ];
        return colors[index % colors.length];
    }



    changeDay(direction) {
        this.currentDayIndex += direction;
        if (this.currentDayIndex < 0) this.currentDayIndex = 0;
        if (this.currentDayIndex >= this.days.length) this.currentDayIndex = this.days.length - 1;

        this.updateDayNavigation();
        this.renderSchedule();
    }

    updateDayNavigation() {
        const currentDay = this.days[this.currentDayIndex];
        document.getElementById('currentDayTitle').textContent =
            currentDay.charAt(0).toUpperCase() + currentDay.slice(1);

        document.getElementById('prevDay').disabled = this.currentDayIndex === 0;
        document.getElementById('nextDay').disabled = this.currentDayIndex === this.days.length - 1;
    }

    renderSchedule() {
        if (this.currentView === 'station') {
            this.renderStationView();
        } else {
            this.renderUserView();
        }
        this.updateDayNavigation();
    }

    renderStationView() {
        const container = document.getElementById('scheduleGrid');
        container.innerHTML = '';
        container.className = 'schedule-grid';
        
        // Always use 4 lanes for station view
        container.style.gridTemplateColumns = '80px repeat(4, 1fr)';

        const currentDay = this.days[this.currentDayIndex];

        // Header row
        const emptyCell = document.createElement('div');
        emptyCell.className = 'time-slot';
        emptyCell.textContent = 'Time';
        container.appendChild(emptyCell);

        this.lanes.forEach(lane => {
            const laneHeader = document.createElement('div');
            laneHeader.className = 'lane-header';
            laneHeader.textContent = lane;
            container.appendChild(laneHeader);
        });

        // Time slots and schedule
        this.timeSlots.forEach(time => {
            const timeCell = document.createElement('div');
            timeCell.className = 'time-slot';
            timeCell.textContent = time;
            container.appendChild(timeCell);

            this.lanes.forEach(lane => {
                const laneCell = document.createElement('div');
                laneCell.className = `lane-cell ${lane.toLowerCase().replace(' ', '')}`;
                laneCell.dataset.time = time;
                laneCell.dataset.lane = lane;

                if (this.schedule[currentDay] && this.schedule[currentDay][time]) {
                    const assignment = this.schedule[currentDay][time][lane];

                    if (assignment && assignment.user !== 'Unassigned') {
                        const user = this.users.find(u => u.id === assignment.userId);
                        const blockStatus = user ? this.isUserBlocked(user, currentDay, time) : false;

                        const userName = document.createElement('div');
                        userName.className = 'user-name';
                        userName.textContent = assignment.user;
                        laneCell.appendChild(userName);

                        if (blockStatus) {
                            laneCell.classList.add(blockStatus);
                            const status = document.createElement('div');
                            status.className = 'user-status';
                            status.textContent = blockStatus === 'lunch' ? 'LUNCH' : 'BLOCKED';
                            laneCell.appendChild(status);
                        }
                    } else {
                        laneCell.textContent = '';
                        laneCell.style.opacity = '0.7';
                    }
                } else {
                    laneCell.textContent = '';
                    laneCell.style.opacity = '0.7';
                }

                container.appendChild(laneCell);
            });
        });
    }

    renderUserView() {
        const container = document.getElementById('scheduleGrid');
        container.innerHTML = '';
        container.className = 'user-grid';
        
        // Set grid columns dynamically based on number of users
        container.style.gridTemplateColumns = `80px repeat(${this.users.length}, 1fr)`;

        const currentDay = this.days[this.currentDayIndex];

        // Header row
        const emptyCell = document.createElement('div');
        emptyCell.className = 'time-slot';
        emptyCell.textContent = 'Time';
        container.appendChild(emptyCell);

        this.users.forEach((user, index) => {
            const userHeader = document.createElement('div');
            userHeader.className = `user-header user-${index % 10}`;
            userHeader.textContent = `${index + 1}. ${user.name}`;
            container.appendChild(userHeader);
        });

        // Time slots and user assignments
        this.timeSlots.forEach(time => {
            const timeCell = document.createElement('div');
            timeCell.className = 'time-slot';
            timeCell.textContent = time;
            container.appendChild(timeCell);

            this.users.forEach((user, userIndex) => {
                const userCell = document.createElement('div');
                userCell.className = `user-cell user-${userIndex % 10}`;
                userCell.dataset.time = time;
                userCell.dataset.user = user.name;

                // Find assignments for this user at this time
                const assignments = [];
                if (this.schedule[currentDay] && this.schedule[currentDay][time]) {
                    this.lanes.forEach(lane => {
                        const assignment = this.schedule[currentDay][time][lane];
                        if (assignment && assignment.userId === user.id) {
                            assignments.push(lane.replace('Station ', 'S'));
                        }
                    });
                }

                const blockStatus = this.isUserBlocked(user, currentDay, time);
                
                if (blockStatus) {
                    userCell.classList.add(blockStatus);
                    const statusDiv = document.createElement('div');
                    statusDiv.textContent = blockStatus === 'lunch' ? 'LUNCH' : 'BLOCKED';
                    userCell.appendChild(statusDiv);
                } else if (assignments.length > 0) {
                    userCell.classList.add('has-assignment');
                    assignments.forEach(assignment => {
                        const assignmentDiv = document.createElement('div');
                        assignmentDiv.textContent = assignment;
                        userCell.appendChild(assignmentDiv);
                    });
                }

                container.appendChild(userCell);
            });
        });
    }

    exportSchedule() {
        const data = {
            users: this.users,
            schedule: this.schedule,
            userBlocks: this.userBlocks,
            generated: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'schedule.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    switchView(view) {
        this.currentView = view;
        document.getElementById('stationView').classList.toggle('active', view === 'station');
        document.getElementById('userView').classList.toggle('active', view === 'user');
        this.selectedCells.clear();
        this.renderSchedule();
    }

    handleKeyPress(e) {
        if (this.selectedCells.size === 0) return;

        // Handle number keys 1-9 for user assignment
        if (e.key >= '1' && e.key <= '9') {
            const userIndex = parseInt(e.key) - 1;
            if (userIndex < this.users.length) {
                this.assignUserToSelectedCells(this.users[userIndex]);
            }
        }
        
        // Handle 'B' key for blocking/unblocking
        if (e.key.toLowerCase() === 'b') {
            this.toggleBlockSelectedCells();
        }
        
        // Handle backspace for deletion
        if (e.key === 'Backspace') {
            this.deleteSelectedCells();
        }
    }

    handleMouseDown(e) {
        const cell = e.target.closest('.lane-cell, .user-cell');
        if (!cell) return;

        this.isDragging = true;
        
        if (!e.ctrlKey && !e.shiftKey) {
            this.selectedCells.clear();
        }
        
        this.toggleCellSelection(cell);
        e.preventDefault();
    }

    handleMouseMove(e) {
        if (!this.isDragging) return;
        
        const cell = e.target.closest('.lane-cell, .user-cell');
        if (cell) {
            this.toggleCellSelection(cell, true);
        }
    }

    handleMouseUp() {
        this.isDragging = false;
    }

    toggleCellSelection(cell, forceAdd = false) {
        const cellId = this.getCellId(cell);
        
        if (forceAdd || !this.selectedCells.has(cellId)) {
            this.selectedCells.add(cellId);
            cell.classList.add('selected');
        } else {
            this.selectedCells.delete(cellId);
            cell.classList.remove('selected');
        }
    }

    getCellId(cell) {
        return `${cell.dataset.time}-${cell.dataset.lane || cell.dataset.user}`;
    }

    assignUserToSelectedCells(user) {
        const currentDay = this.days[this.currentDayIndex];
        
        this.selectedCells.forEach(cellId => {
            const [time, laneOrUser] = cellId.split('-');
            
            if (this.currentView === 'station') {
                // Station view: assign user to specific lane at specific time
                if (!this.schedule[currentDay]) this.schedule[currentDay] = {};
                if (!this.schedule[currentDay][time]) {
                    this.schedule[currentDay][time] = {
                        'Station 1': null,
                        'Station 2': null,
                        'Station 3': null,
                        'Lobby': null
                    };
                }
                
                this.schedule[currentDay][time][laneOrUser] = {
                    user: user.name,
                    userId: user.id
                };
            } else {
                // User view: assign specific user to selected time slots
                // The laneOrUser here is the user name from the selected cell
                if (!this.schedule[currentDay]) this.schedule[currentDay] = {};
                if (!this.schedule[currentDay][time]) {
                    this.schedule[currentDay][time] = {
                        'Station 1': null,
                        'Station 2': null,
                        'Station 3': null,
                        'Lobby': null
                    };
                }
                
                // Find first available lane for the selected user
                for (const lane of this.lanes) {
                    if (!this.schedule[currentDay][time][lane]) {
                        this.schedule[currentDay][time][lane] = {
                            user: user.name,
                            userId: user.id
                        };
                        break;
                    }
                }
            }
        });
        
        this.selectedCells.clear();
        this.renderSchedule();
    }

    toggleBlockSelectedCells() {
        const currentDay = this.days[this.currentDayIndex];
        
        this.selectedCells.forEach(cellId => {
            const [time, laneOrUser] = cellId.split('-');
            
            if (this.currentView === 'user') {
                // Find the user by name
                const user = this.users.find(u => u.name === laneOrUser);
                if (user) {
                    // Initialize user blocks if needed
                    if (!this.userBlocks[user.id]) {
                        this.userBlocks[user.id] = {};
                    }
                    if (!this.userBlocks[user.id][currentDay]) {
                        this.userBlocks[user.id][currentDay] = [];
                    }
                    
                    // Toggle block status
                    const timeBlocks = this.userBlocks[user.id][currentDay];
                    const timeIndex = timeBlocks.indexOf(time);
                    
                    if (timeIndex > -1) {
                        // Remove block
                        timeBlocks.splice(timeIndex, 1);
                    } else {
                        // Add block
                        timeBlocks.push(time);
                        
                        // Also remove any existing assignments for this user at this time
                        if (this.schedule[currentDay] && this.schedule[currentDay][time]) {
                            for (const lane of this.lanes) {
                                const assignment = this.schedule[currentDay][time][lane];
                                if (assignment && assignment.userId === user.id) {
                                    this.schedule[currentDay][time][lane] = null;
                                }
                            }
                        }
                    }
                }
            }
        });
        
        this.selectedCells.clear();
        this.renderSchedule();
    }

    deleteSelectedCells() {
        const currentDay = this.days[this.currentDayIndex];
        
        this.selectedCells.forEach(cellId => {
            const [time, laneOrUser] = cellId.split('-');
            
            if (this.currentView === 'station') {
                if (this.schedule[currentDay] && this.schedule[currentDay][time]) {
                    this.schedule[currentDay][time][laneOrUser] = null;
                }
            } else {
                // User view: remove all assignments for this user at this time
                if (this.schedule[currentDay] && this.schedule[currentDay][time]) {
                    for (const lane of this.lanes) {
                        const assignment = this.schedule[currentDay][time][lane];
                        if (assignment && assignment.user === laneOrUser) {
                            this.schedule[currentDay][time][lane] = null;
                        }
                    }
                }
            }
        });
        
        this.selectedCells.clear();
        this.renderSchedule();
    }

    loadSampleData() {
        // Add sample users for demonstration
        this.addUser('Alice Johnson', '12:00', '13:00');
        this.addUser('Bob Smith', '12:30', '13:30');
        this.addUser('Carol Davis', '11:30', '12:30');
        this.addUser('David Wilson', '13:00', '14:00');
    }
}

// Initialize the system when page loads
document.addEventListener('DOMContentLoaded', () => {
    new SchedulingSystem();
});