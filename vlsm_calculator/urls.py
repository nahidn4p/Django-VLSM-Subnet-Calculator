"""
URL configuration for vlsm_calculator app
"""

from django.urls import path
from . import views

app_name = 'vlsm_calculator'

urlpatterns = [
    path('', views.index, name='index'),
    path('calculate/basic/', views.calculate_basic, name='calculate_basic'),
    path('calculate/advanced/', views.calculate_advanced, name='calculate_advanced'),
]

