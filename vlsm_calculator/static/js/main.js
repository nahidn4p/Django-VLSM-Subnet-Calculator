// VLSM Calculator JavaScript

let currentSubnets = [];
let sortDirection = {};

// Tab switching
document.addEventListener('DOMContentLoaded', function() {
    const basicTab = document.getElementById('basic-tab');
    const advancedTab = document.getElementById('advanced-tab');
    const basicForm = document.getElementById('basic-form');
    const advancedForm = document.getElementById('advanced-form');

    basicTab.addEventListener('click', () => {
        basicTab.classList.add('border-indigo-600', 'text-indigo-600');
        basicTab.classList.remove('text-gray-500');
        advancedTab.classList.remove('border-indigo-600', 'text-indigo-600');
        advancedTab.classList.add('text-gray-500');
        basicForm.classList.remove('hidden');
        advancedForm.classList.add('hidden');
    });

    advancedTab.addEventListener('click', () => {
        advancedTab.classList.add('border-indigo-600', 'text-indigo-600');
        advancedTab.classList.remove('text-gray-500');
        basicTab.classList.remove('border-indigo-600', 'text-indigo-600');
        basicTab.classList.add('text-gray-500');
        advancedForm.classList.remove('hidden');
        basicForm.classList.add('hidden');
    });

    // Form submissions
    document.getElementById('basic-calculator-form').addEventListener('submit', handleBasicSubmit);
    document.getElementById('advanced-calculator-form').addEventListener('submit', handleAdvancedSubmit);

    // Table search
    document.getElementById('table-search').addEventListener('input', handleTableSearch);

    // Export button
    document.getElementById('export-btn').addEventListener('click', exportToCSV);

    // Sortable table headers
    document.querySelectorAll('.sortable').forEach(header => {
        header.addEventListener('click', () => handleSort(header.dataset.column));
    });
});

// Handle basic form submission
async function handleBasicSubmit(e) {
    e.preventDefault();
    const formData = {
        ip_range: document.getElementById('basic-ip').value,
        cidr: document.getElementById('basic-cidr').value,
        num_subnets: document.getElementById('basic-num-subnets').value
    };

    await calculateSubnets('/calculate/basic/', formData);
}

// Handle advanced form submission
async function handleAdvancedSubmit(e) {
    e.preventDefault();
    const requirements = document.getElementById('advanced-requirements').value
        .split(/[,\n]/)
        .map(s => s.trim())
        .filter(s => s);

    const formData = {
        ip_range: document.getElementById('advanced-ip').value,
        cidr: document.getElementById('advanced-cidr').value,
        subnet_requirements: requirements
    };

    await calculateSubnets('/calculate/advanced/', formData);
}

// Calculate subnets via API
async function calculateSubnets(url, data) {
    hideError();
    showLoading();

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': window.csrftoken || getCookie('csrftoken')
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            currentSubnets = result.subnets;
            displayResults(result.subnets, data);
        } else {
            showError(result.error || 'An error occurred');
        }
    } catch (error) {
        showError('Network error: ' + error.message);
    } finally {
        hideLoading();
    }
}

// Display results
function displayResults(subnets, inputData) {
    // Show results section
    document.getElementById('results-section').classList.remove('hidden');

    // Update summary
    const summaryText = `Calculated ${subnets.length} subnet${subnets.length !== 1 ? 's' : ''} from ${inputData.ip_range}/${inputData.cidr}`;
    document.getElementById('summary-text').textContent = summaryText;

    // Build table
    buildTable(subnets);

    // Build visual hierarchy
    buildVisualHierarchy(subnets);

    // Scroll to results
    document.getElementById('results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Build results table
function buildTable(subnets) {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';

    subnets.forEach((subnet, index) => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50 transition-colors';
        row.dataset.subnetIndex = index;

        const subnetNumber = subnet.subnet_number || (index + 1);
        const firstHost = subnet.first_host || 'N/A';
        const lastHost = subnet.last_host || 'N/A';

        row.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${subnetNumber}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-mono">${subnet.network}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-mono">${subnet.broadcast}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">/${subnet.cidr}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${subnet.usable_hosts}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-mono">${subnet.subnet_mask}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm">
                <button onclick="toggleRowDetails(${index})" 
                        class="text-indigo-600 hover:text-indigo-900 font-semibold">
                    <i class="fas fa-chevron-down" id="chevron-${index}"></i> Details
                </button>
            </td>
        `;

        // Expandable details row
        const detailsRow = document.createElement('tr');
        detailsRow.id = `details-${index}`;
        detailsRow.className = 'hidden bg-indigo-50';
        detailsRow.innerHTML = `
            <td colspan="7" class="px-6 py-4">
                <div class="grid md:grid-cols-2 gap-4">
                    <div>
                        <p class="text-sm font-semibold text-gray-700 mb-2">Subnet Information</p>
                        <div class="space-y-1 text-sm text-gray-600">
                            <p><span class="font-medium">First Host:</span> <span class="font-mono">${firstHost}</span></p>
                            <p><span class="font-medium">Last Host:</span> <span class="font-mono">${lastHost}</span></p>
                            <p><span class="font-medium">Total Addresses:</span> ${subnet.total_addresses}</p>
                            <p><span class="font-medium">Wildcard Mask:</span> <span class="font-mono">${subnet.wildcard_mask}</span></p>
                            ${subnet.required_hosts !== undefined ? `<p><span class="font-medium">Required Hosts:</span> ${subnet.required_hosts}</p>` : ''}
                        </div>
                    </div>
                    <div>
                        <p class="text-sm font-semibold text-gray-700 mb-2">Address Range</p>
                        <div class="bg-white p-3 rounded border border-gray-200">
                            <p class="text-xs text-gray-500 mb-1">Network</p>
                            <p class="font-mono text-sm font-semibold text-indigo-600">${subnet.network}</p>
                            <div class="my-2 border-t border-gray-200"></div>
                            <p class="text-xs text-gray-500 mb-1">Usable Range</p>
                            <p class="font-mono text-sm">${firstHost} - ${lastHost}</p>
                            <div class="my-2 border-t border-gray-200"></div>
                            <p class="text-xs text-gray-500 mb-1">Broadcast</p>
                            <p class="font-mono text-sm font-semibold text-red-600">${subnet.broadcast}</p>
                        </div>
                    </div>
                </div>
            </td>
        `;

        tbody.appendChild(row);
        tbody.appendChild(detailsRow);
    });
}

// Toggle row details
function toggleRowDetails(index) {
    const detailsRow = document.getElementById(`details-${index}`);
    const chevron = document.getElementById(`chevron-${index}`);
    
    if (detailsRow.classList.contains('hidden')) {
        detailsRow.classList.remove('hidden');
        chevron.classList.remove('fa-chevron-down');
        chevron.classList.add('fa-chevron-up');
    } else {
        detailsRow.classList.add('hidden');
        chevron.classList.remove('fa-chevron-up');
        chevron.classList.add('fa-chevron-down');
    }
}

// Build visual hierarchy
function buildVisualHierarchy(subnets) {
    const container = document.getElementById('visual-hierarchy');
    container.innerHTML = '';

    subnets.forEach((subnet, index) => {
        const subnetNumber = subnet.subnet_number || (index + 1);
        const percentage = (subnet.total_addresses / Math.pow(2, 32 - subnet.cidr)) * 100;
        
        const subnetCard = document.createElement('div');
        subnetCard.className = 'bg-gradient-to-r from-indigo-100 to-purple-100 rounded-lg p-4 border-l-4 border-indigo-500 hover:shadow-lg transition-all';
        
        subnetCard.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <h4 class="font-bold text-gray-800">
                    <i class="fas fa-network-wired mr-2 text-indigo-600"></i>Subnet ${subnetNumber}
                </h4>
                <span class="text-sm font-semibold text-indigo-600">/${subnet.cidr}</span>
            </div>
            <div class="grid md:grid-cols-4 gap-4 text-sm">
                <div>
                    <p class="text-gray-600">Network</p>
                    <p class="font-mono font-semibold text-gray-800">${subnet.network}</p>
                </div>
                <div>
                    <p class="text-gray-600">Broadcast</p>
                    <p class="font-mono font-semibold text-gray-800">${subnet.broadcast}</p>
                </div>
                <div>
                    <p class="text-gray-600">Usable Hosts</p>
                    <p class="font-semibold text-indigo-600">${subnet.usable_hosts}</p>
                </div>
                <div>
                    <p class="text-gray-600">Address Space</p>
                    <div class="w-full bg-gray-200 rounded-full h-2 mt-1">
                        <div class="bg-indigo-600 h-2 rounded-full" style="width: ${Math.min(percentage, 100)}%"></div>
                    </div>
                </div>
            </div>
        `;
        
        container.appendChild(subnetCard);
    });
}

// Table sorting
function handleSort(column) {
    const tbody = document.getElementById('table-body');
    const rows = Array.from(tbody.querySelectorAll('tr:not([id^="details-"])'));
    
    // Toggle sort direction
    sortDirection[column] = sortDirection[column] === 'asc' ? 'desc' : 'asc';
    const direction = sortDirection[column];

    // Update sort icons
    document.querySelectorAll('.sortable i.fa-sort').forEach(icon => {
        icon.className = 'fas fa-sort ml-1 text-gray-400';
    });
    const activeHeader = document.querySelector(`[data-column="${column}"] i.fa-sort`);
    activeHeader.className = direction === 'asc' 
        ? 'fas fa-sort-up ml-1 text-indigo-600' 
        : 'fas fa-sort-down ml-1 text-indigo-600';

    // Sort rows
    rows.sort((a, b) => {
        const aIndex = parseInt(a.dataset.subnetIndex);
        const bIndex = parseInt(b.dataset.subnetIndex);
        const aSubnet = currentSubnets[aIndex];
        const bSubnet = currentSubnets[bIndex];

        let aValue, bValue;

        switch(column) {
            case 'subnet_number':
                aValue = aSubnet.subnet_number || (aIndex + 1);
                bValue = bSubnet.subnet_number || (bIndex + 1);
                break;
            case 'network':
                aValue = ipToInt(aSubnet.network);
                bValue = ipToInt(bSubnet.network);
                break;
            case 'broadcast':
                aValue = ipToInt(aSubnet.broadcast);
                bValue = ipToInt(bSubnet.broadcast);
                break;
            case 'cidr':
                aValue = aSubnet.cidr;
                bValue = bSubnet.cidr;
                break;
            case 'usable_hosts':
                aValue = aSubnet.usable_hosts;
                bValue = bSubnet.usable_hosts;
                break;
            default:
                return 0;
        }

        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
    });

    // Re-append sorted rows (with their detail rows)
    rows.forEach(row => {
        const index = parseInt(row.dataset.subnetIndex);
        const detailsRow = document.getElementById(`details-${index}`);
        tbody.removeChild(row);
        if (detailsRow) tbody.removeChild(detailsRow);
        tbody.appendChild(row);
        if (detailsRow) tbody.appendChild(detailsRow);
    });
}

// Table search/filter
function handleTableSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#table-body tr:not([id^="details-"])');

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const detailsRow = document.getElementById(`details-${row.dataset.subnetIndex}`);
        
        if (text.includes(searchTerm)) {
            row.classList.remove('hidden');
            if (detailsRow && !detailsRow.classList.contains('hidden')) {
                detailsRow.classList.remove('hidden');
            }
        } else {
            row.classList.add('hidden');
            if (detailsRow) detailsRow.classList.add('hidden');
        }
    });
}

// Export to CSV
function exportToCSV() {
    if (currentSubnets.length === 0) return;

    const headers = ['#', 'Network', 'Broadcast', 'CIDR', 'Subnet Mask', 'Wildcard Mask', 'First Host', 'Last Host', 'Usable Hosts', 'Total Addresses'];
    const rows = currentSubnets.map((subnet, index) => {
        const subnetNumber = subnet.subnet_number || (index + 1);
        return [
            subnetNumber,
            subnet.network,
            subnet.broadcast,
            `/${subnet.cidr}`,
            subnet.subnet_mask,
            subnet.wildcard_mask,
            subnet.first_host,
            subnet.last_host,
            subnet.usable_hosts,
            subnet.total_addresses
        ];
    });

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vlsm_subnets_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

// Helper functions
function ipToInt(ip) {
    return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet), 0) >>> 0;
}

function showError(message) {
    document.getElementById('error-message').textContent = message;
    document.getElementById('error-alert').classList.remove('hidden');
}

function hideError() {
    document.getElementById('error-alert').classList.add('hidden');
}

function showLoading() {
    // Could add a loading spinner here
}

function hideLoading() {
    // Hide loading spinner
}

function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

