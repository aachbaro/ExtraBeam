"""
api/urls.py
Layer  : Backend — routage API
Role   : Déclare toutes les URLs de l'API Rivebelle v2.
         Préfixe /api/ ajouté dans config/urls.py.
"""

from django.urls import path
from .company_lookup import CompanyLookupView
from .guest_recruitment import GuestCreateView, GuestOpenView, GuestBillingView, GuestClaimView
from .recruitment_views import (RequestListView, RequestDetailView, OfferActionView,
    MessageView, TimesheetView, PrepareInvoiceView, PreferencesView, NotificationsView, PushView)
from .einvoicing.views import ConnectView, CallbackView, StatusView, SyncView, FinalizeView, SubmitView, WebhookView, SandboxInvoiceView
from .payments import InvoiceCheckoutView, StripeWebhookView

from .contact_views import ContactDetailView, ContactsView, ContactStatusView, ProfileSearchView
from .dev_views import DevAccountDeleteView, DevAccountsView, DevLoginView
from .views import (
    AdminAccountDetailView,
    AdminOverviewView,
    AvatarFileView,
    ClientContactDetailView,
    ClientContactsView,
    ClientDashboardView,
    ClientTemplateDetailView,
    ClientTemplatesView,
    ExperienceDetailView,
    ExperiencesView,
    FactureDetailView,
    FacturesView,
    GoogleLoginView,
    HealthView,
    LoginView,
    InvoiceClientsView,
    MissionDetailView,
    MissionsView,
    ProfileAccountDeleteView,
    ProfileOverviewView,
    RegisterView,
    SkillDetailView,
    SkillsView,
    SlotDetailView,
    SlotsView,
    UnavailabilitiesView,
    UnavailabilityDetailView,
)

urlpatterns = [
    path('company-lookup/', CompanyLookupView.as_view()),
    path('guest/requests/', GuestCreateView.as_view()),
    path('guest/<uuid:guest_id>/open/', GuestOpenView.as_view()),
    path('requests/<uuid:pk>/guest/billing/', GuestBillingView.as_view()),
    path('requests/<uuid:pk>/guest/claim/', GuestClaimView.as_view()),
    path('requests/', RequestListView.as_view()),
    path('requests/<uuid:pk>/', RequestDetailView.as_view()),
    path('requests/<uuid:pk>/offers/<int:offer_id>/action/', OfferActionView.as_view()),
    path('requests/<uuid:pk>/offers/<int:offer_id>/messages/', MessageView.as_view()),
    path('requests/<uuid:pk>/offers/<int:offer_id>/timesheet/', TimesheetView.as_view()),
    path('requests/<uuid:pk>/offers/<int:offer_id>/invoice/', PrepareInvoiceView.as_view()),
    path('notifications/', NotificationsView.as_view()),
    path('notifications/preferences/', PreferencesView.as_view()),
    path('notifications/push/', PushView.as_view()),
    path("invoices/<int:invoice_id>/checkout/", InvoiceCheckoutView.as_view()),
    path("webhooks/stripe/", StripeWebhookView.as_view()),
    path("einvoicing/connect/", ConnectView.as_view()),
    path("einvoicing/callback/", CallbackView.as_view()),
    path("einvoicing/status/", StatusView.as_view()),
    path("einvoicing/sync/", SyncView.as_view()),
    path("einvoicing/sandbox-invoice/", SandboxInvoiceView.as_view()),
    path("invoices/<int:invoice_id>/finalize/", FinalizeView.as_view()),
    path("invoices/<int:invoice_id>/submit-electronic/", SubmitView.as_view()),
    path("webhooks/superpdp/", WebhookView.as_view()),
    # --- Santé ---
    path("health/", HealthView.as_view(), name="health"),

    # --- Dev auth (DEBUG=True uniquement) ---
    path("dev/accounts/", DevAccountsView.as_view(), name="dev-accounts"),
    path("dev/login/", DevLoginView.as_view(), name="dev-login"),
    path("dev/accounts/<str:username>/", DevAccountDeleteView.as_view(), name="dev-account-delete"),

    # --- Avatars uploadés ---
    path("avatars/<str:avatar_id>/", AvatarFileView.as_view(), name="avatar-file"),

    # --- Auth locale / Google ---
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/google/", GoogleLoginView.as_view(), name="google-login"),

    # --- Espace client ---
    path("client/dashboard/", ClientDashboardView.as_view(), name="client-dashboard"),
    path("client/templates/", ClientTemplatesView.as_view(), name="client-templates"),
    path("client/templates/<int:template_id>/", ClientTemplateDetailView.as_view(), name="client-template-detail"),
    path("client/contacts/", ClientContactsView.as_view(), name="client-contacts"),
    path("client/contacts/<int:contact_id>/", ClientContactDetailView.as_view(), name="client-contact-detail"),

    # --- Contacts mutuels ---
    path("contacts/", ContactsView.as_view(), name="contacts"),
    path("contacts/status/<slug:slug>/", ContactStatusView.as_view(), name="contact-status"),
    path("contacts/<slug:slug>/", ContactDetailView.as_view(), name="contact-detail"),
    path("profiles/search/", ProfileSearchView.as_view(), name="profile-search"),

    # --- Admin ---
    path("admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("admin/accounts/<int:account_id>/", AdminAccountDetailView.as_view(), name="admin-account-detail"),

    # --- Profil public ---
    path("profiles/<slug:slug>/", ProfileOverviewView.as_view(), name="profile-overview"),
    path("profiles/<slug:slug>/account/delete/", ProfileAccountDeleteView.as_view(), name="profile-account-delete"),

    # --- Experiences ---
    path("profiles/<slug:slug>/experiences/", ExperiencesView.as_view(), name="experiences"),
    path("profiles/<slug:slug>/experiences/<int:experience_id>/", ExperienceDetailView.as_view(), name="experience-detail"),

    # --- Skills ---
    path("profiles/<slug:slug>/skills/", SkillsView.as_view(), name="skills"),
    path("profiles/<slug:slug>/skills/<int:skill_id>/", SkillDetailView.as_view(), name="skill-detail"),

    # --- Slots ---
    path("profiles/<slug:slug>/slots/", SlotsView.as_view(), name="slots"),
    path("profiles/<slug:slug>/slots/<int:slot_id>/", SlotDetailView.as_view(), name="slot-detail"),

    # --- Unavailabilities ---
    path("profiles/<slug:slug>/unavailabilities/", UnavailabilitiesView.as_view(), name="unavailabilities"),
    path("profiles/<slug:slug>/unavailabilities/<int:unavailability_id>/", UnavailabilityDetailView.as_view(), name="unavailability-detail"),

    # --- Missions ---
    path("profiles/<slug:slug>/missions/", MissionsView.as_view(), name="missions"),
    path("profiles/<slug:slug>/missions/<int:mission_id>/", MissionDetailView.as_view(), name="mission-detail"),
    path("profiles/<slug:slug>/invoice-clients/", InvoiceClientsView.as_view(), name="invoice-clients"),

    # --- Factures ---
    path("profiles/<slug:slug>/factures/", FacturesView.as_view(), name="factures"),
    path("profiles/<slug:slug>/factures/<int:facture_id>/", FactureDetailView.as_view(), name="facture-detail"),
]
