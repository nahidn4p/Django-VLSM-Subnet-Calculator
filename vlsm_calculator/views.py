"""
Views for VLSM Calculator
"""

from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
import json

from .utils import calculate_vlsm, calculate_basic_vlsm, validate_ip_range


def index(request):
    """Main calculator page."""
    return render(request, 'vlsm_calculator/index.html')


@require_http_methods(["POST"])
def calculate_basic(request):
    """Handle basic VLSM calculation."""
    try:
        data = json.loads(request.body) if request.content_type == 'application/json' else request.POST
        
        ip_range = data.get('ip_range', '').strip()
        cidr = data.get('cidr', '').strip()
        num_subnets = data.get('num_subnets', '').strip()
        
        # Validate inputs
        if not ip_range:
            return JsonResponse({'success': False, 'error': 'IP address is required'}, status=400)
        
        if not cidr:
            return JsonResponse({'success': False, 'error': 'CIDR notation is required'}, status=400)
        
        try:
            cidr = int(cidr)
            if cidr < 0 or cidr > 32:
                return JsonResponse({'success': False, 'error': 'CIDR must be between 0 and 32'}, status=400)
        except ValueError:
            return JsonResponse({'success': False, 'error': 'CIDR must be a valid number'}, status=400)
        
        if not num_subnets:
            return JsonResponse({'success': False, 'error': 'Number of subnets is required'}, status=400)
        
        try:
            num_subnets = int(num_subnets)
            if num_subnets <= 0:
                return JsonResponse({'success': False, 'error': 'Number of subnets must be positive'}, status=400)
        except ValueError:
            return JsonResponse({'success': False, 'error': 'Number of subnets must be a valid number'}, status=400)
        
        # Calculate
        success, error_msg, subnets = calculate_basic_vlsm(ip_range, cidr, num_subnets)
        
        if not success:
            return JsonResponse({'success': False, 'error': error_msg}, status=400)
        
        # Convert network objects to strings for JSON serialization
        for subnet in subnets:
            if 'network_obj' in subnet:
                del subnet['network_obj']
        
        return JsonResponse({
            'success': True,
            'subnets': subnets,
            'total_subnets': len(subnets)
        })
        
    except Exception as e:
        return JsonResponse({'success': False, 'error': f'An error occurred: {str(e)}'}, status=500)


@require_http_methods(["POST"])
def calculate_advanced(request):
    """Handle advanced VLSM calculation with specific subnet requirements."""
    try:
        data = json.loads(request.body) if request.content_type == 'application/json' else request.POST
        
        ip_range = data.get('ip_range', '').strip()
        cidr = data.get('cidr', '').strip()
        subnet_requirements = data.get('subnet_requirements', [])
        
        # Validate inputs
        if not ip_range:
            return JsonResponse({'success': False, 'error': 'IP address is required'}, status=400)
        
        if not cidr:
            return JsonResponse({'success': False, 'error': 'CIDR notation is required'}, status=400)
        
        try:
            cidr = int(cidr)
            if cidr < 0 or cidr > 32:
                return JsonResponse({'success': False, 'error': 'CIDR must be between 0 and 32'}, status=400)
        except ValueError:
            return JsonResponse({'success': False, 'error': 'CIDR must be a valid number'}, status=400)
        
        if not subnet_requirements:
            return JsonResponse({'success': False, 'error': 'At least one subnet requirement is needed'}, status=400)
        
        # Convert to list of integers
        if isinstance(subnet_requirements, str):
            # Try to parse as comma-separated or newline-separated
            subnet_requirements = [s.strip() for s in subnet_requirements.replace('\n', ',').split(',') if s.strip()]
        
        try:
            subnet_requirements = [int(req) for req in subnet_requirements]
        except (ValueError, TypeError):
            return JsonResponse({'success': False, 'error': 'Subnet requirements must be valid numbers'}, status=400)
        
        if any(req < 0 for req in subnet_requirements):
            return JsonResponse({'success': False, 'error': 'Subnet requirements must be non-negative'}, status=400)
        
        # Calculate
        success, error_msg, subnets = calculate_vlsm(ip_range, cidr, subnet_requirements)
        
        if not success:
            return JsonResponse({'success': False, 'error': error_msg}, status=400)
        
        # Convert network objects to strings for JSON serialization
        for subnet in subnets:
            if 'network_obj' in subnet:
                del subnet['network_obj']
        
        return JsonResponse({
            'success': True,
            'subnets': subnets,
            'total_subnets': len(subnets)
        })
        
    except Exception as e:
        return JsonResponse({'success': False, 'error': f'An error occurred: {str(e)}'}, status=500)
