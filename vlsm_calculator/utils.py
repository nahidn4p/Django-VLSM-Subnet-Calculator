"""
VLSM Calculation Utilities
Handles IP address manipulation and subnet calculations
"""

import ipaddress
from typing import List, Dict, Tuple, Optional


def ip_to_int(ip: str) -> int:
    """Convert IP address string to integer."""
    return int(ipaddress.IPv4Address(ip))


def int_to_ip(ip_int: int) -> str:
    """Convert integer to IP address string."""
    return str(ipaddress.IPv4Address(ip_int))


def validate_ip_range(ip: str, cidr: Optional[int] = None) -> Tuple[bool, str, Optional[ipaddress.IPv4Network]]:
    """
    Validate IP address and optional CIDR notation.
    Returns (is_valid, error_message, network_object)
    """
    try:
        if cidr is not None:
            network_str = f"{ip}/{cidr}"
            network = ipaddress.IPv4Network(network_str, strict=False)
        else:
            # Just validate IP
            ipaddress.IPv4Address(ip)
            network = None
        return True, "", network
    except ValueError as e:
        return False, str(e), None


def calculate_subnet_info(network: ipaddress.IPv4Network) -> Dict:
    """Calculate detailed information for a subnet."""
    network_address = str(network.network_address)
    broadcast_address = str(network.broadcast_address)
    first_host = str(list(network.hosts())[0]) if network.num_addresses > 2 else "N/A"
    last_host = str(list(network.hosts())[-1]) if network.num_addresses > 2 else "N/A"
    usable_hosts = network.num_addresses - 2 if network.num_addresses > 2 else network.num_addresses
    subnet_mask = str(network.netmask)
    wildcard_mask = str(network.hostmask)
    cidr = network.prefixlen
    
    return {
        'network': network_address,
        'broadcast': broadcast_address,
        'first_host': first_host,
        'last_host': last_host,
        'usable_hosts': usable_hosts,
        'total_addresses': network.num_addresses,
        'subnet_mask': subnet_mask,
        'wildcard_mask': wildcard_mask,
        'cidr': cidr,
        'network_obj': network,
    }


def sort_subnets_by_size(subnet_sizes: List[int], descending: bool = True) -> List[Tuple[int, int]]:
    """
    Sort subnet sizes for optimal allocation.
    Returns list of (original_index, size) tuples.
    """
    indexed = [(i, size) for i, size in enumerate(subnet_sizes)]
    indexed.sort(key=lambda x: x[1], reverse=descending)
    return indexed


def calculate_vlsm(ip_range: str, cidr: int, subnet_requirements: List[int]) -> Tuple[bool, str, List[Dict]]:
    """
    Calculate VLSM subnets from IP range and subnet size requirements.
    
    Args:
        ip_range: Starting IP address (e.g., "192.168.1.0")
        cidr: CIDR notation for the main network (e.g., 24)
        subnet_requirements: List of required host counts for each subnet
    
    Returns:
        Tuple of (success, error_message, list_of_subnet_dicts)
    """
    # Validate input
    is_valid, error_msg, main_network = validate_ip_range(ip_range, cidr)
    if not is_valid:
        return False, error_msg, []
    
    if main_network is None:
        return False, "Invalid network configuration", []
    
    # Validate subnet requirements
    if not subnet_requirements or len(subnet_requirements) == 0:
        return False, "At least one subnet requirement must be specified", []
    
    if any(size < 0 for size in subnet_requirements):
        return False, "Subnet sizes must be non-negative", []
    
    # Sort requirements from largest to smallest for optimal allocation
    sorted_requirements = sort_subnets_by_size(subnet_requirements, descending=True)
    
    subnets = []
    current_ip = int(main_network.network_address)
    main_network_end = int(main_network.broadcast_address)
    
    for orig_idx, required_hosts in sorted_requirements:
        # Calculate required prefix length
        # We need: 2^(32 - prefix) - 2 >= required_hosts
        # So: 32 - prefix >= log2(required_hosts + 2)
        # prefix <= 32 - ceil(log2(required_hosts + 2))
        
        if required_hosts == 0:
            # Special case: /32 subnet (single address)
            required_prefix = 32
        else:
            import math
            required_prefix = 32 - math.ceil(math.log2(required_hosts + 2))
        
        # Ensure prefix is at least as large as main network
        if required_prefix < main_network.prefixlen:
            return False, f"Subnet requirement {required_hosts} hosts is too large for network {ip_range}/{cidr}", []
        
        # Create subnet
        try:
            subnet = ipaddress.IPv4Network((current_ip, required_prefix), strict=False)
        except ValueError:
            return False, f"Failed to create subnet starting at {int_to_ip(current_ip)}", []
        
        # Check if subnet fits in remaining space
        subnet_end = int(subnet.broadcast_address)
        if subnet_end > main_network_end:
            return False, f"Insufficient address space. Cannot allocate subnet with {required_hosts} hosts.", []
        
        # Calculate subnet info
        subnet_info = calculate_subnet_info(subnet)
        subnet_info['original_index'] = orig_idx
        subnet_info['required_hosts'] = required_hosts
        subnets.append(subnet_info)
        
        # Move to next available IP (after current subnet's broadcast)
        current_ip = subnet_end + 1
        
        # Check if we've exhausted the network
        if current_ip > main_network_end:
            break
    
    # Check if all subnets were allocated
    if len(subnets) < len(subnet_requirements):
        return False, "Insufficient address space to allocate all required subnets", []
    
    # Restore original order
    subnets.sort(key=lambda x: x['original_index'])
    
    return True, "", subnets


def calculate_basic_vlsm(ip_range: str, cidr: int, num_subnets: int) -> Tuple[bool, str, List[Dict]]:
    """
    Calculate VLSM for basic mode: divide network into equal-sized subnets.
    
    Args:
        ip_range: Starting IP address
        cidr: CIDR notation for main network
        num_subnets: Number of subnets to create
    
    Returns:
        Tuple of (success, error_message, list_of_subnet_dicts)
    """
    if num_subnets <= 0:
        return False, "Number of subnets must be positive", []
    
    # Validate network
    is_valid, error_msg, main_network = validate_ip_range(ip_range, cidr)
    if not is_valid:
        return False, error_msg, []
    
    if main_network is None:
        return False, "Invalid network configuration", []
    
    # Calculate subnet size
    total_addresses = main_network.num_addresses
    addresses_per_subnet = total_addresses // num_subnets
    
    # Calculate required prefix length for each subnet
    import math
    if addresses_per_subnet <= 2:
        subnet_prefix = 32
    else:
        subnet_prefix = 32 - math.ceil(math.log2(addresses_per_subnet))
    
    # Ensure subnet prefix is valid
    if subnet_prefix < main_network.prefixlen:
        return False, f"Cannot divide {ip_range}/{cidr} into {num_subnets} subnets", []
    
    subnets = []
    current_ip = int(main_network.network_address)
    main_network_end = int(main_network.broadcast_address)
    
    for i in range(num_subnets):
        try:
            subnet = ipaddress.IPv4Network((current_ip, subnet_prefix), strict=False)
        except ValueError:
            return False, f"Failed to create subnet {i+1}", []
        
        subnet_end = int(subnet.broadcast_address)
        if subnet_end > main_network_end:
            return False, f"Insufficient address space for subnet {i+1}", []
        
        subnet_info = calculate_subnet_info(subnet)
        subnet_info['subnet_number'] = i + 1
        subnets.append(subnet_info)
        
        current_ip = subnet_end + 1
        if current_ip > main_network_end:
            break
    
    if len(subnets) < num_subnets:
        return False, f"Could only create {len(subnets)} out of {num_subnets} requested subnets", []
    
    return True, "", subnets

