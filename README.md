# VLSM Subnet Calculator

A modern, feature-rich Variable Length Subnet Mask (VLSM) calculator built with Django and Tailwind CSS.

## Features

- **Basic Mode**: Divide a network into equal-sized subnets
- **Advanced Mode**: Allocate subnets with specific host requirements
- **Interactive Table**: Sortable, filterable table with expandable rows showing detailed subnet information
- **Visual Hierarchy**: Visual representation of subnet allocation
- **Export Functionality**: Export results to CSV
- **Modern UI**: Beautiful, responsive design with Tailwind CSS

## Installation

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Run migrations (if needed):
```bash
python manage.py migrate
```

3. Collect static files:
```bash
python manage.py collectstatic --noinput
```

4. Run the development server:
```bash
python manage.py runserver
```

5. Open your browser and navigate to `http://127.0.0.1:8000/`

## Usage

### Basic Mode
1. Enter the starting IP address (e.g., `192.168.1.0`)
2. Enter the CIDR notation (e.g., `24`)
3. Enter the number of subnets you want to create
4. Click "Calculate Subnets"

### Advanced Mode
1. Enter the starting IP address and CIDR notation
2. Enter subnet requirements as comma-separated or newline-separated values (e.g., `50, 30, 20, 10`)
3. Click "Calculate Subnets"

The calculator will automatically allocate subnets optimally, starting with the largest requirements.

## Features Details

- **Sortable Table**: Click on column headers to sort by Network, Broadcast, CIDR, or Usable Hosts
- **Search/Filter**: Use the search box to filter subnets
- **Expandable Rows**: Click "Details" to see comprehensive subnet information
- **Visual Hierarchy**: See a visual representation of all allocated subnets
- **Export CSV**: Download results as a CSV file for further analysis

## Project Structure

```
VLSM/
├── VLSM/              # Django project settings
├── vlsm_calculator/   # Main application
│   ├── utils.py       # VLSM calculation logic
│   ├── views.py       # View handlers
│   ├── urls.py        # URL routing
│   ├── templates/     # HTML templates
│   └── static/        # CSS and JavaScript files
└── manage.py          # Django management script
```

## Technologies Used

- Django 4.2+
- Tailwind CSS (via CDN)
- Font Awesome (for icons)
- Vanilla JavaScript (for interactivity)

## License

This project is open source and available for personal and commercial use.

