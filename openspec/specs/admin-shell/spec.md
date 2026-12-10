# admin-shell Specification

## Purpose
Aplicación web progresiva de Nexgate: sesión con cookie httpOnly, organización activa, navegación por permisos, cliente generado del contrato, presentación de errores, interfaz en español, sistema de diseño y tema, selector de propiedad por permiso y las pantallas de propiedades, de espacios y puertas, de ocupaciones, de reservas, de permisos (personas, métodos de ingreso, permisos, horarios y prueba de acceso), de dispositivos (con el código de reclamo) y de eventos.

## Requirements

### Requirement: Installable progressive web application
The web application SHALL be a single-page progressive web application that can be installed on phones and computers, SHALL keep only its static files in the device cache, and SHALL never store API responses in the device cache.

#### Scenario: Install the application
- **WHEN** a user opens the application in a browser that supports installation
- **THEN** the browser offers to install it with the Nexgate name and icon, and once installed it opens in its own window

#### Scenario: Open without network
- **WHEN** an installed application is opened without network
- **THEN** it shows its frame and a notice that there is no connection, and shows no data from a previous session

#### Scenario: API responses are not cached
- **WHEN** a user has used the application and the device cache is inspected
- **THEN** it contains only the static files of the application and no response from the API

### Requirement: Sign-in and session
The web application SHALL let a user sign in with email and password, SHALL keep the access token only in memory and the refresh token only in a cookie that scripts cannot read, SHALL renew the session before the access token expires, and SHALL let the user sign out.

#### Scenario: Sign in
- **WHEN** a user signs in with valid credentials and a single membership
- **THEN** the application shows the home of that organization with the user's email and organization name

#### Scenario: Invalid credentials
- **WHEN** a user signs in with invalid credentials
- **THEN** the application shows a single message that the email or password is not valid, without saying which one

#### Scenario: Too many attempts
- **WHEN** sign-in attempts exceed the rate allowed by the server
- **THEN** the application shows that there were too many attempts and to try again in a minute

#### Scenario: Reload keeps the session
- **WHEN** a signed-in user reloads the page or reopens the installed application while the session is valid
- **THEN** the application restores the session without asking for credentials

#### Scenario: Tokens are not readable by scripts
- **WHEN** a user is signed in
- **THEN** neither the access token nor the refresh token is stored in local storage, session storage or a cookie readable by scripts

#### Scenario: Expired session
- **WHEN** the session can no longer be renewed, because it was revoked or expired
- **THEN** the application returns to the sign-in page and discards all data of the session

#### Scenario: Sign out
- **WHEN** a user signs out
- **THEN** the server revokes the session, the application discards all its data and shows the sign-in page, and reloading does not restore the session

### Requirement: Active organization
The web application SHALL work on one active organization at a time, SHALL ask a user with several memberships to choose it, and SHALL let the user switch it, changing the active organization only through the server.

#### Scenario: Several memberships
- **WHEN** a user with memberships in several organizations signs in
- **THEN** the application lists those organizations and enters the chosen one

#### Scenario: Switch organization
- **WHEN** a user switches to another organization from the menu
- **THEN** the application obtains new tokens for that organization, discards every cached datum of the previous one, and shows the navigation of its permissions there

#### Scenario: Membership ended
- **WHEN** the user's membership in the active organization ends while the application is open
- **THEN** the next renewal fails for that organization and the application asks the user to choose another one or to sign in again

### Requirement: Navigation by permissions
The web application SHALL show the sections of the organization (home, sites, members and platform) and, inside a site, the sections of that site, each one only to users with the read permission of that section in the active organization, and the platform section only to platform operators. Navigation SHALL only adapt the interface and SHALL NOT replace the checks of the server.

#### Scenario: Administrator
- **WHEN** an administrator of an organization signs in and enters a site
- **THEN** the navigation shows home, sites and members, and for the site spaces and access points, access, devices and events, and not platform

#### Scenario: Guard
- **WHEN** a guard signs in and enters a site
- **THEN** the navigation shows home and sites, and for the site spaces and access points, access, devices and events, and not members

#### Scenario: Resident
- **WHEN** a resident signs in
- **THEN** the navigation shows only the home and sites, and no section inside a site

#### Scenario: Platform operator
- **WHEN** a platform operator signs in
- **THEN** the navigation shows platform

#### Scenario: Section without permission by address
- **WHEN** a user opens by address a section it has no permission for
- **THEN** the application shows a page that says the user has no permission for that section, and requests no data of it

#### Scenario: Section not built yet
- **WHEN** a user with permission opens a section whose screens are not built yet
- **THEN** the application shows that the section arrives in a coming change

### Requirement: Client generated from the contract
The web application SHALL call the API only through a client whose types are generated from the versioned API contract, and its verification SHALL fail when the generated types do not match the contract.

#### Scenario: Contract changes
- **WHEN** the versioned API contract changes and the types are not regenerated
- **THEN** the verification of the web application fails and says how to regenerate them

#### Scenario: Requests use the active session
- **WHEN** the application calls an operation that requires authentication
- **THEN** the request carries the current access token, and a request answered with HTTP 401 is retried once after renewing the session

### Requirement: Error presentation
The web application SHALL present the errors of the API in Spanish: validation errors next to each field, missing permission, missing resource, too many attempts, no connection and unexpected errors with their correlation identifier, without showing internal details.

#### Scenario: Validation errors
- **WHEN** an operation is rejected with HTTP 400 and errors per field
- **THEN** each message appears next to its field

#### Scenario: Missing permission
- **WHEN** an operation is rejected with HTTP 403
- **THEN** the application says the user has no permission for that operation

#### Scenario: Unexpected error
- **WHEN** an operation fails with HTTP 500
- **THEN** the application shows a generic message with the correlation identifier of the request

#### Scenario: No connection
- **WHEN** an operation cannot reach the server
- **THEN** the application says there is no connection and lets the user retry

### Requirement: Sites screen
The web application SHALL let users list the sites of the active organization they can see, let users with permission to manage sites create and modify them, and let users with permission to manage sites in the whole organization delete a site after confirming, showing the message of the server when the site is not empty.

#### Scenario: List sites
- **WHEN** a user with permission to read sites opens the sites section
- **THEN** the application lists the visible sites with their name and time zone

#### Scenario: Create a site
- **WHEN** an administrator creates a site with a valid name and time zone
- **THEN** the site appears in the list without reloading the page

#### Scenario: Read-only users
- **WHEN** a user without permission to manage sites opens the sites section
- **THEN** the application shows no action to create, modify or delete sites

#### Scenario: Invalid site
- **WHEN** an administrator creates a site with an empty name
- **THEN** the form shows the server's message next to the name field

#### Scenario: Delete an empty site
- **WHEN** an administrator with organization scope deletes an empty site and confirms
- **THEN** the site disappears from the list without reloading the page, and nothing is deleted if the administrator cancels

#### Scenario: Site that is not empty
- **WHEN** an administrator deletes a site that has spaces or devices and confirms
- **THEN** the confirmation shows the message of the server and the site stays in the list

#### Scenario: Manager scoped to a site
- **WHEN** a user who can manage only one site opens the sites section
- **THEN** the application offers to modify that site and offers no action to delete it

### Requirement: Spanish interface
The web application SHALL show every text of its interface in Spanish from a translation catalog, so that other languages can be added without changing the screens.

#### Scenario: Texts come from the catalog
- **WHEN** the verification of the web application runs
- **THEN** it fails if a key used by a screen is missing from the Spanish catalog

### Requirement: Visual identity
The web application SHALL present the Nexgate visual identity consistently on every screen, in the browser and once installed: the Nexgate logo, the brand colors and the brand typeface, and it SHALL load every visual resource from its own origin, so that it looks the same without network.

#### Scenario: Brand on every screen
- **WHEN** a user opens the sign-in page, the choice of organization or any section
- **THEN** the screen shows the Nexgate logo and uses the brand colors and typeface

#### Scenario: Installed application
- **WHEN** a user installs the application
- **THEN** the icon, the splash screen and the window bar use the Nexgate logo and brand colors

#### Scenario: Without network
- **WHEN** an installed application is opened without network
- **THEN** the frame keeps the brand typeface and logo, because no visual resource is requested from another origin

### Requirement: Color theme
The web application SHALL offer a light theme and a dark theme, SHALL follow the theme of the operating system by default, SHALL let the user choose light, dark or system from the user menu, and SHALL remember that choice on the device, storing nothing else besides it. The chosen theme SHALL apply before the first screen is painted.

#### Scenario: Follow the system
- **WHEN** a user who never chose a theme opens the application with the operating system in dark mode
- **THEN** the application shows the dark theme, and switches to light when the operating system switches to light

#### Scenario: Choose a theme
- **WHEN** a user chooses the light theme from the user menu while the operating system is in dark mode
- **THEN** the application switches to light at once and keeps it after reloading the page

#### Scenario: Choice survives the session
- **WHEN** a user who chose the dark theme signs out
- **THEN** the sign-in page keeps the dark theme

#### Scenario: Only the preference is stored
- **WHEN** a user chose a theme and the storage of the browser is inspected
- **THEN** it contains only the theme preference and no token nor datum of the session

#### Scenario: No flash
- **WHEN** a user with the dark theme chosen reloads the page
- **THEN** the page is never painted in the light theme while loading

### Requirement: Loading and empty states
The web application SHALL show placeholders with the shape of the content while a list is loading, and SHALL show an empty state that explains what the section holds when a list has no items, including the main action of the section only when the user has permission to perform it.

#### Scenario: Loading
- **WHEN** a user opens the sites section and the list has not arrived yet
- **THEN** the application shows placeholders with the shape of the site cards and announces to assistive technologies that the content is loading

#### Scenario: Empty list with permission
- **WHEN** an administrator opens the sites section and the organization has no sites
- **THEN** the application shows an empty state that explains what a site is and offers to create the first one

#### Scenario: Empty list without permission
- **WHEN** a user without permission to manage sites opens the sites section and sees no site
- **THEN** the application shows the empty state without the action to create a site

### Requirement: Visual accessibility
The web application SHALL keep a contrast of at least WCAG 2.1 AA for text and controls in both themes, SHALL show a visible focus indicator on every interactive control reached with the keyboard, SHALL let every action be performed with the keyboard, and SHALL disable its animations when the operating system asks to reduce motion.

#### Scenario: Keyboard focus
- **WHEN** a user moves through the sign-in page, the navigation, the user menu and the sites form with the keyboard
- **THEN** every control shows a visible focus indicator and can be activated with the keyboard

#### Scenario: Contrast
- **WHEN** the text and control colors of both themes are checked
- **THEN** body text and controls reach at least the WCAG 2.1 AA contrast ratio against their background

#### Scenario: Reduced motion
- **WHEN** the operating system asks to reduce motion
- **THEN** panels, menus and navigation appear without animations

### Requirement: Space tree screen
The web application SHALL show the spaces of the chosen site as a tree that starts at its root and can be expanded, collapsed and filtered by name, with each access point shown under the space it leads to, SHALL show for the chosen space its details, the access points that lead to it and its access path, and SHALL let users who can manage spaces add, modify and delete spaces only where they can manage them. It SHALL NOT offer to create, rename or delete the root.

#### Scenario: Show the tree
- **WHEN** a user with permission to read spaces opens a site whose spaces are a building with floors and units
- **THEN** the application shows the site at the top, the building under it, its floors under the building and the units under each floor, each one with the name of its type

#### Scenario: Filter by name
- **WHEN** a user writes part of the name of a unit in the filter
- **THEN** the tree shows that unit and the spaces that contain it, and hides the others

#### Scenario: Details and access path
- **WHEN** a user chooses a unit
- **THEN** the application shows its type, whether it is a common area, the access points that lead to it, and the access points of its access path from outside to the unit in order

#### Scenario: Site without spaces
- **WHEN** an administrator opens a site that has only its root space
- **THEN** the application shows the root and offers to add a space or an access point under it, without offering to create a root

#### Scenario: Root space actions
- **WHEN** an administrator chooses the root space
- **THEN** the application offers to add a child space and to change whether it is a common area, shows its name as changed from the site, and offers neither to rename it nor to delete it

#### Scenario: Add a child space
- **WHEN** an administrator adds a floor under a building with a valid name
- **THEN** the floor appears under the building without reloading the page

#### Scenario: Conflict from the server
- **WHEN** an administrator adds a space with the name of one of its siblings
- **THEN** the form shows the message of the server and keeps the data entered

#### Scenario: Delete with confirmation
- **WHEN** an administrator deletes a leaf space and confirms
- **THEN** the space disappears from the tree, and nothing is deleted if the administrator cancels

#### Scenario: Space that cannot be deleted
- **WHEN** a user who manages spaces without the administrator role of the organization or the site deletes a space that has children or access points
- **THEN** the application shows the message of the server and the space stays in the tree

#### Scenario: Site without a root
- **WHEN** a user opens a site whose root space is missing
- **THEN** the application says that the site has no space tree yet and offers no action to create spaces

#### Scenario: Read-only users
- **WHEN** a guard opens the spaces section
- **THEN** the application shows the tree with its access points, the details and the access paths without any action to create, modify or delete

#### Scenario: Manager scoped to a space
- **WHEN** a user who can manage spaces only in building A opens the site
- **THEN** the application shows the whole tree of the site and offers to modify and add spaces only inside building A

### Requirement: Access screen for subjects
The web application SHALL list the subjects of the chosen site with the name and document of their persons, SHALL show the credentials and grants of the chosen subject and the record of its person according to the permissions of the user, and SHALL let users who manage access and people of the whole site register subjects with the full person record, correct records, and maintain credentials and grants. Dates and times SHALL be entered and shown in the time zone of the site.

#### Scenario: List subjects
- **WHEN** a user with permission to read access opens the access section of a site
- **THEN** the application lists the subjects of the site as "Last names, First names" with their document, ordered by last names, and lets the user filter them by name or document number

#### Scenario: Subject details
- **WHEN** a user chooses a subject
- **THEN** the application shows its credentials with their type and whether they are valid, not valid yet or expired, and its grants with the effect, the target with its full path, the schedule, the validity and the remaining uses

#### Scenario: Full person record
- **WHEN** an administrator registers a subject
- **THEN** the form asks, in sections, for the document (type, issuing country and number), last names and first names, birth date, sex, nationality, phone, email and address, and marks every missing required field next to it

#### Scenario: Existing person
- **WHEN** an administrator types a document that is already in the registry
- **THEN** the form fills in the record of that person, says that the person is already registered and that changes apply to the whole platform, and saving links the subject to that person

#### Scenario: Record by permission
- **WHEN** an administrator chooses a subject
- **THEN** the application shows the full record of its person, and a guard sees only the name and document

#### Scenario: Incomplete record
- **WHEN** a user opens a subject created before the registry existed
- **THEN** the application marks that its record is incomplete and, to an administrator, offers to complete it

#### Scenario: No personal data
- **WHEN** an administrator opens or saves the record of a person
- **THEN** no personal data of the record is in the address of the page, the storage of the browser or the console

#### Scenario: Register a credential
- **WHEN** an administrator registers a card with a value for a subject
- **THEN** the credential appears in the details of the subject without its value, and the value is no longer in the form, the address of the page or the storage of the browser

#### Scenario: PIN is hidden while typing
- **WHEN** an administrator types the value of a PIN credential
- **THEN** the field hides the value

#### Scenario: Duplicate credential
- **WHEN** an administrator registers a credential with the type and value of another credential of the site
- **THEN** the form shows the message of the server and the credential is not created

#### Scenario: Grant to a unit within a schedule
- **WHEN** an administrator grants a subject access to unit 5B with the schedule "Lunes a viernes de 8 a 17"
- **THEN** the grant appears in the details of the subject with its target "Torre A › Piso 5 › 5B" and its schedule

#### Scenario: Validity in the time zone of the site
- **WHEN** an administrator of a site in America/Argentina/Cordoba gives a grant validity from 2026-12-01 08:00
- **THEN** the application sends the instant 2026-12-01T11:00:00Z and shows 01/12/2026 08:00 back, whatever the time zone of the browser

#### Scenario: Deny grant
- **WHEN** an administrator creates a grant with the deny effect
- **THEN** the form does not offer a maximum of uses, and the grant is marked as a denial that wins over any permission

#### Scenario: Subject in use
- **WHEN** an administrator deletes a subject that has credentials or grants and confirms
- **THEN** the application shows the message of the server and the subject stays in the list

#### Scenario: Read-only users
- **WHEN** a guard opens the access section
- **THEN** the application shows the subjects with name and document, their credentials and grants and the schedules without any action to create, modify or delete

### Requirement: Schedules screen
The web application SHALL list the schedules of the chosen site with their windows described in words, and SHALL let users with permission to manage access of the whole site create, modify and delete schedules with an editor of windows by days of the week and start and end times.

#### Scenario: Windows in words
- **WHEN** a user opens the schedules of a site with a schedule from Monday to Friday from 08:00 to 17:00
- **THEN** the application shows it as "Lunes a viernes, 08:00 a 17:00"

#### Scenario: Create a schedule with two windows
- **WHEN** an administrator creates a schedule with a window from Monday to Friday from 08:00 to 17:00 and another on Saturday from 09:00 to 13:00
- **THEN** the schedule appears in the list with both windows without reloading the page

#### Scenario: Invalid window
- **WHEN** an administrator saves a window without days or whose end is not later than its start
- **THEN** the form marks that window and does not send it

#### Scenario: Schedule in use
- **WHEN** an administrator deletes a schedule that a grant uses and confirms
- **THEN** the application shows the message of the server and the schedule stays in the list

### Requirement: Access test
The web application SHALL let users with permission to read access of the whole site test whether a credential would open an access point of the site now or at a date and time of the site, SHALL show the decision and its reason in words, and SHALL offer the same test from each access point of the spaces and access points section. The tested value SHALL NOT be kept after the test.

#### Scenario: Allowed pass
- **WHEN** a user tests the card of a subject with an allow grant to unit 5B at the unit door within its schedule
- **THEN** the application shows that the person would pass, because a permission allows it at that moment

#### Scenario: Denied pass with its reason
- **WHEN** a user tests a value that no credential of the site has
- **THEN** the application shows that the person would not pass, because the credential is unknown, expired or not valid yet

#### Scenario: Deny wins
- **WHEN** a user tests a credential of a subject with an allow grant and a deny grant that apply at that moment
- **THEN** the application shows that the person would not pass, because a denial wins over any permission

#### Scenario: Test from an access point
- **WHEN** a user with permission to read access chooses "Probar acceso" on an access point of the spaces and access points section
- **THEN** the test opens with that access point already chosen

#### Scenario: Without access permission
- **WHEN** a user who can read spaces but not access opens the access points of a site
- **THEN** the application does not offer "Probar acceso"

#### Scenario: Test is not an event
- **WHEN** a user runs a test
- **THEN** the application says that the test does not open the door, is not recorded and does not use up uses

### Requirement: Devices screen
The web application SHALL list the devices of the chosen site, SHALL show for the chosen device its state, last contact, policy synchronization, firmware, certificate expiration and controlled access points, and SHALL let users who manage devices of the whole site register, rename, assign access points, issue a new claim code, revoke and delete devices.

#### Scenario: List devices
- **WHEN** a user with permission to read devices opens the devices section of a site
- **THEN** the application lists the devices of the site ordered by name, each with its state

#### Scenario: Device details
- **WHEN** a user chooses an active device that contacted the server two minutes ago, reported an older policy version than the current one and controls the main gate
- **THEN** the application shows that it is online, that it was last seen two minutes ago, that a policy update is pending, its firmware and certificate expiration, and the main gate

#### Scenario: Device without contact
- **WHEN** a user chooses an active device whose last contact was an hour ago
- **THEN** the application shows that it has no contact and since when

#### Scenario: Certificate about to expire
- **WHEN** a user chooses a device whose certificate expires in less than 30 days
- **THEN** the application warns that the certificate is about to expire

#### Scenario: Assign access points
- **WHEN** an administrator assigns the main gate and the hall door to a device
- **THEN** the device shows exactly those access points without reloading the page

#### Scenario: Access point of another device
- **WHEN** an administrator opens the assignment of access points of a device while another device controls the main gate
- **THEN** the main gate cannot be chosen and shows the name of the device that controls it

#### Scenario: Revoke with confirmation
- **WHEN** an administrator revokes a device and confirms
- **THEN** the device shows the revoked state, and the confirmation explained that the device stops working until it is claimed again with a new code

#### Scenario: Read-only users
- **WHEN** a guard opens the devices section
- **THEN** the application shows the devices and their details without any action to register, modify, assign, issue codes, revoke or delete

### Requirement: Claim code presentation
The web application SHALL show the claim code of a device only right after registering the device or issuing a new code, as readable text and as a QR code with the same text, with its expiration in the time zone of the site and an action to copy it, and SHALL discard it when the user closes that view.

#### Scenario: Code after registering
- **WHEN** an administrator registers a device
- **THEN** the application shows the claim code, its QR code, its expiration and a copy action, and says that the code will not be shown again

#### Scenario: Code is not kept
- **WHEN** an administrator closes the view of a claim code
- **THEN** the code is no longer in the page, the address or the storage of the browser, and the details of the device show only that a claim is pending and until when

#### Scenario: New code
- **WHEN** an administrator issues a new claim code for an active device and confirms
- **THEN** the application shows the new code, and the confirmation explained that the device stops working until it is claimed with it

### Requirement: Events screen
The web application SHALL list the access events of the chosen site from the most recent, with filters by access point, subject and range of dates kept in the address, SHALL load older events on request, and SHALL refresh the list every 15 seconds while the page is visible, the range has no end and the user did not pause it.

#### Scenario: List events
- **WHEN** a guard opens the events section of a site
- **THEN** the application lists the events from the most recent, each with its time in the time zone of the site, access point, subject, result with its reason in words and device

#### Scenario: Subject without access permission
- **WHEN** a user who can read events but not access opens the events section
- **THEN** the application shows the events without the names of the subjects and requests no subjects

#### Scenario: Filter by access point and dates
- **WHEN** a user filters the events by the main gate and a range of dates
- **THEN** the application lists only the events of the main gate in that range, and the filters remain after reloading the page

#### Scenario: Load more
- **WHEN** a user asks for more events at the end of the list
- **THEN** the application adds the next page of older events without repeating any

#### Scenario: New events arrive
- **WHEN** a device sends a new event while a user has the events section open
- **THEN** within 15 seconds the event appears at the top, highlighted, and assistive technologies announce how many new events arrived

#### Scenario: Paused
- **WHEN** a user pauses the refresh
- **THEN** the application requests no new events until the user resumes it

#### Scenario: Event recorded offline
- **WHEN** an event was received more than two minutes after it happened
- **THEN** the application marks it as recorded without connection

### Requirement: Property naming
The web application SHALL call a site "propiedad" in every text of its interface, including the navigation, empty states, error messages and the type of the root space, SHALL serve the sites section at the address `/propiedades` and the sections of a site under `/propiedades/{id}`, and SHALL NOT show the word "sitio" anywhere. Identifiers of the API, such as paths, permissions and error codes, SHALL NOT change.

#### Scenario: Section name
- **WHEN** a user with permission to read sites looks at the navigation
- **THEN** the section is called "Propiedades" and opens the address `/propiedades`

#### Scenario: Old address
- **WHEN** a user opens a saved address under `/sitios`
- **THEN** the application shows the properties section at `/propiedades`, keeping the rest of the address

#### Scenario: Chosen property in the address
- **WHEN** a user enters a property and opens one of its sections
- **THEN** the address carries the property in its path, under `/propiedades/{id}`

#### Scenario: Root space type
- **WHEN** a user looks at the root space of a site in the space tree
- **THEN** its type is shown as "Propiedad"

#### Scenario: Catalog without the old name
- **WHEN** the verification of the web application runs
- **THEN** it fails if a text of the Spanish catalog contains the word "sitio"

### Requirement: Property navigation
The web application SHALL let the user enter a site from the list of sites or from the home, SHALL serve the spaces and access points, access, devices and events sections of a site under the address of that site, SHALL show while inside a site its name, a way to switch to another visible site and a way back to the list, and SHALL NOT ask the user to choose the site again in each section.

#### Scenario: Enter a site
- **WHEN** a user chooses the site "Torre Alvear" in the list of sites
- **THEN** the application opens the first section of that site the user can see, at an address under `/propiedades/{id}`, and shows "Torre Alvear" in the navigation

#### Scenario: Move between sections of a site
- **WHEN** a user inside a site goes from spaces and access points to events
- **THEN** the application shows the events of the same site without asking which site

#### Scenario: Switch to another site
- **WHEN** a user viewing the devices of site A switches to site B from the navigation
- **THEN** the application shows the devices of site B

#### Scenario: Back to the list
- **WHEN** a user inside a site chooses to see all sites
- **THEN** the application shows the list of sites

#### Scenario: Site that is not available
- **WHEN** a user opens by address a site that the user cannot see or that does not exist
- **THEN** the application says that the site is not available, offers to go to the list of sites, and requests no data of any section of that site

#### Scenario: Old section address
- **WHEN** a user opens a saved address of a section with the site in the parameter `propiedad`
- **THEN** the application shows that section of that site under `/propiedades/{id}`, keeping the rest of the address

#### Scenario: Home shows the sites
- **WHEN** a user with permission to read sites opens the home
- **THEN** the application shows the visible sites as entries to enter each of them

### Requirement: Sections of a site by permission
Inside a site, the web application SHALL show the spaces and access points section when the read permission of spaces reaches that site with any scope, and SHALL show the access, devices and events sections only when the read permission of each covers the whole site (organization or site scope). A section of a site that the user cannot see SHALL show the page that says the user has no permission, without requesting its data.

#### Scenario: Space-scoped guard
- **WHEN** a guard whose permissions cover site A entirely and only a space of site B enters site B
- **THEN** the navigation of site B shows only spaces and access points, and requests no access data, devices or events of site B

#### Scenario: Section of a site without permission by address
- **WHEN** that guard opens by address the access section of site B
- **THEN** the application shows that the user has no permission for that section and requests no access data of site B

### Requirement: Entry methods of a subject
The web application SHALL call credentials "métodos de ingreso", SHALL show for the chosen subject its automatic document method, with the document abbreviated only to users who can read people, and its manual methods, SHALL let users who manage access suspend and enable the document method, and SHALL offer in the manual registration only card, RF remote and PIN. The access test SHALL let the user choose the method, and ask for the PIN when the document is typed.

#### Scenario: Document method of a person
- **WHEN** an administrator opens a subject linked to a person with DNI 30.123.456
- **THEN** the entry methods show "Documento", marked as automatic, with "DNI ···456", and the manual methods below

#### Scenario: Suspend from the record
- **WHEN** an administrator suspends the document method and confirms
- **THEN** the method shows that it is suspended and offers to enable it again

#### Scenario: Manual registration
- **WHEN** an administrator adds an entry method to a subject
- **THEN** the form offers card, RF remote and PIN, and not the document

#### Scenario: Test a typed document
- **WHEN** a user tests an access point with a document typed without the PIN
- **THEN** the result is denied and says that the PIN is required, and neither value stays in the page address or the browser

### Requirement: Groups in the person record
The web application SHALL show, in the details of a subject, the groups the subject belongs to with its role in each, each identified by its occupied spaces and its holder and linked to the detail of its first space.

#### Scenario: Groups of a person
- **WHEN** an administrator opens a subject who is the holder of the occupancy of 5B and a member of the occupancy of office 3
- **THEN** the details show both occupancies by their spaces with the roles holder and member, each linked to its space

### Requirement: Reservations screen
The web application SHALL show, inside a site and to users who can read access on the whole site, a reservations section with the reservations of the next 30 days by day, with status, group, time and authorized persons. Users who can manage access SHALL request by person, found by name or document, with a day, a start and a quantity within the space rules, and SHALL approve, reject, cancel and change authorized persons. Times SHALL use the site time zone.

#### Scenario: Agenda of a space
- **WHEN** an administrator opens the reservations of the party room
- **THEN** the application lists its reservations by day, each with its status, group and time

#### Scenario: Approve a pending reservation
- **WHEN** an administrator approves a pending reservation
- **THEN** the reservation shows as approved without reloading the page

#### Scenario: Overlap message
- **WHEN** an administrator approves a reservation that overlaps an approved one
- **THEN** the application shows the message of the server and the reservation stays pending

#### Scenario: Read-only users
- **WHEN** a guard opens the reservations section
- **THEN** the application shows the agenda without actions

#### Scenario: Request by person
- **WHEN** an administrator finds a person by document number, chooses Saturday, 20:00 and 6 hours for the party room
- **THEN** the form shows that it goes from 20:00 to 02:00, does not ask for the group when the person has only one, and the new reservation appears as pending

#### Scenario: Person in several groups
- **WHEN** an administrator chooses a person who is a member of two groups
- **THEN** the form asks to choose one of those two groups

#### Scenario: Only valid times
- **WHEN** an administrator requests the party room, from 10:00 to 02:00 with a maximum of 8 hours, starting at 22:00
- **THEN** the form offers start hours only within the schedule and at most 4 hours

### Requirement: Reservation settings in the space detail
The web application SHALL show, in the detail of a common space, whether it requires reservation, its scope and its time rules, and SHALL let users who can manage spaces change them.

#### Scenario: Mark a space as requiring reservation
- **WHEN** an administrator marks the party room as requiring reservation only for guests
- **THEN** the detail of the space shows it and the space appears in the reservations section

#### Scenario: Set the time rules
- **WHEN** an administrator sets the party room by hours, with a maximum of 8, from 10:00 to 02:00
- **THEN** the detail of the space shows those rules

### Requirement: Occupancy and permissions naming
The web application SHALL call a group "ocupación" and its link to a space "espacio ocupado" in every text, SHALL call the access section "Permisos" and serve it at `permisos` inside a site, SHALL NOT show the word "grupo", and SHALL redirect the old addresses of the occupancies section (`ocupaciones?ocupacion=X` and `grupos?grupo=X`) to the detail of the first space of that occupancy with the occupancy open. Identifiers of the API SHALL NOT change.

#### Scenario: Section names
- **WHEN** an administrator looks at the sections of a site
- **THEN** there is a section called "Permisos" at the address ending in `permisos`, and there is no occupancies section

#### Scenario: Old addresses
- **WHEN** a user opens a saved address of a site ending in `ocupaciones?ocupacion=X`, `grupos?grupo=X` or `accesos`
- **THEN** the application shows the detail of the first space of the occupancy X with that occupancy open, or the permissions section

#### Scenario: Grant origin
- **WHEN** an administrator looks at a grant given by an occupancy
- **THEN** its origin reads "Por la ocupación"

#### Scenario: Catalog without the old name
- **WHEN** the verification of the web application runs
- **THEN** it fails if a text of the Spanish catalog contains the word "grupo"

### Requirement: Members screen
The web application SHALL show, to users who can read members, the members of the active organization with their email and their role assignments, each with its scope in words and its validity when it has one, and SHALL let them filter the list by email. It SHALL show only members of the active organization.

#### Scenario: List members
- **WHEN** an administrator opens the members section
- **THEN** the application lists the members of the active organization by email, each with its roles and their scope, such as "Guardia · Propiedad Torre Norte"

#### Scenario: Space scope in words
- **WHEN** a member holds a role with the scope of a space
- **THEN** the role shows the property and the path of that space

#### Scenario: Filter by email
- **WHEN** an administrator types part of an email in the filter
- **THEN** the list shows only the members whose email contains it

#### Scenario: Another organization
- **WHEN** an administrator switches to another organization
- **THEN** the members section shows only the members of the new active organization

#### Scenario: Without permission to manage
- **WHEN** a user who can read members but not manage them opens the section
- **THEN** the application shows the list without the actions to invite, assign, revoke or remove

### Requirement: Member invitations
The web application SHALL let users who can manage members invite a person by email with one role and one scope (the organization, a property or a space), SHALL show the invitation link once with its expiration and a way to copy it, and SHALL keep the token neither in the address, nor in browser storage, nor in the data cache.

#### Scenario: Invite a guard to a property
- **WHEN** an administrator invites an email as guard with the scope of a property
- **THEN** the application shows the invitation link, its expiration and a button to copy it, and warns that the link is shown only once

#### Scenario: Invite with space scope
- **WHEN** an administrator chooses the scope of a space
- **THEN** the form asks for the property and then offers the spaces of that property by their path

#### Scenario: Invalid invitation
- **WHEN** an administrator sends an invitation with a malformed email or without a scope
- **THEN** the form marks the fields and sends nothing, and an error of the server is shown next to its field

#### Scenario: Link discarded
- **WHEN** the administrator closes the dialog of the invitation link
- **THEN** the token is no longer available in the application

### Requirement: Member roles and removal
The web application SHALL let users who can manage members assign a role with a scope and optional validity to a member, revoke a role and remove a member, asking for confirmation before revoking or removing, and SHALL show the message of the server when the action would leave the organization without an administrator.

#### Scenario: Assign a role with validity
- **WHEN** an administrator assigns the employee role with the scope of a property, valid until a date
- **THEN** the member shows the new role with its scope and its validity without reloading the page

#### Scenario: Revoke a role
- **WHEN** an administrator revokes a role of a member and confirms
- **THEN** the role no longer appears on that member

#### Scenario: Remove a member
- **WHEN** an administrator removes a member and confirms
- **THEN** the member no longer appears in the list

#### Scenario: Last administrator
- **WHEN** an administrator tries to remove the only administrator of the organization, or to revoke that role
- **THEN** the application shows the message of the server and the member keeps the role

### Requirement: Invitation acceptance page
The web application SHALL offer a page, reachable without a session from the invitation link, that accepts the invitation creating an account with a chosen password or, when the email already has an account, after signing in with that account, and SHALL show a single message for an invalid, expired or used link.

#### Scenario: Accept with a new account
- **WHEN** a person opens the invitation link, chooses a valid password twice and accepts
- **THEN** the application shows that the account was created and takes the person to sign in

#### Scenario: Passwords do not match
- **WHEN** the person types two different passwords
- **THEN** the form says that they do not match and sends nothing

#### Scenario: Email with an account
- **WHEN** the invitation is for an email that already has an account and the person is not signed in
- **THEN** the page asks to sign in with that account and, once signed in, a button accepts the invitation and enters the new organization

#### Scenario: Invalid link
- **WHEN** a person opens a link whose invitation does not exist, expired or was already used, and tries to accept it
- **THEN** the page shows a single message asking for a new invitation

#### Scenario: Token out of the address
- **WHEN** the page reads the token of the link
- **THEN** the token no longer appears in the address bar or in the browser history

### Requirement: Occupancies in the space detail
The web application SHALL show, in the detail of a space that is neither common nor the root and to users who can read access on the whole site, the groups that occupy that space, each identified by its occupied spaces and its holder, with its members and validity.

#### Scenario: Occupancies of a unit
- **WHEN** an administrator opens unit 5B, occupied by the group of García that also occupies parking 12
- **THEN** the detail shows that group as "5B, Cochera 12 · García, Laura" with its members

#### Scenario: Common space
- **WHEN** an administrator opens the party room, a common space
- **THEN** the detail does not show the occupancies section

#### Scenario: Read-only users
- **WHEN** a guard opens unit 5B
- **THEN** the application shows its occupancies without actions to change them

### Requirement: Occupancy management from the space
The web application SHALL let users who can manage access, from the detail of a space, add a new group with its holder, assign a group of the site that already exists, remove a group from the space, and manage a group (members and roles, holder transfer, delegations, other occupied spaces and the permissions of the whole group) without leaving the space.

#### Scenario: New occupancy
- **WHEN** an administrator adds an occupancy to 5B choosing García as holder
- **THEN** the detail of 5B shows the new occupancy without reloading the page

#### Scenario: Assign an existing occupancy
- **WHEN** an administrator opens parking 12 and assigns the occupancy of 5B
- **THEN** parking 12 shows that occupancy, and the occupancy lists both spaces

#### Scenario: Remove the last space
- **WHEN** an administrator removes from 5B an occupancy that occupies no other space
- **THEN** the confirmation says that the occupancy will be deleted with its members, and after confirming it no longer appears

#### Scenario: Manage from the space
- **WHEN** an administrator transfers the holder of an occupancy from the detail of 5B and confirms
- **THEN** the occupancy shows the new holder without leaving the spaces section

### Requirement: Access points in the space tree
The web application SHALL show each access point of the site in the space tree under the space it leads to, found by the name filter, and SHALL show for a chosen access point its type, the space it leads to, the space it is entered from or that it is entered from outside, and its fail mode explained in words. It SHALL let users who can manage the target space modify and delete it, and SHALL NOT show a separate access points tab.

#### Scenario: Door under its space
- **WHEN** a user opens a site where the door of unit 5B leads to 5B from the hallway of floor 5
- **THEN** the tree shows that door under 5B, and choosing it shows that it leads to 5B from the hallway and its fail mode

#### Scenario: Entrance of the site
- **WHEN** an access point leads to the root of the site from outside
- **THEN** the tree shows it under the root and its details say that it is entered from outside

#### Scenario: Filter finds a door
- **WHEN** a user writes part of the name of a door in the filter
- **THEN** the tree shows that door and the spaces that contain it

#### Scenario: Access point that cannot be deleted
- **WHEN** an administrator deletes an access point controlled by a device and confirms
- **THEN** the application shows the message of the server and the access point stays in the tree

#### Scenario: Old address of the doors tab
- **WHEN** a user opens a saved address of the spaces section with the doors tab chosen
- **THEN** the application shows the spaces section with its tree

#### Scenario: Read-only users
- **WHEN** a guard chooses an access point in the tree
- **THEN** the application shows its details without any action to modify or delete

### Requirement: One catalog of space and door types
The web application SHALL offer, when adding inside a space, a single list with the types of space, car park and parking included, and the types of access point, grouped, and SHALL ask, for an access point, its name, the space it is entered from (optional) and its fail mode with no value chosen beforehand, leading to the space where it is added, and SHALL explain that it protects the entrance to that space and to everything it contains.

#### Scenario: Add a door inside a unit
- **WHEN** an administrator adds inside unit 5B the type door, with a name, the hallway as origin and fail-secure mode
- **THEN** the door appears under 5B in the tree without reloading the page

#### Scenario: Add a space with the same list
- **WHEN** an administrator adds inside a building the type floor
- **THEN** the form asks only for the data of a space and the floor appears under the building

#### Scenario: Fail mode is required
- **WHEN** an administrator chooses a door type in the list
- **THEN** no fail mode is chosen beforehand, and the form explains what happens to the door without power in each mode

#### Scenario: Gate of a car park
- **WHEN** an administrator adds a gate inside the car park "Estacionamiento"
- **THEN** the form says that the gate protects the entrance to "Estacionamiento" and to everything it contains

#### Scenario: Car park and parking in the list
- **WHEN** an administrator opens the list of types inside a space
- **THEN** the list offers "Estacionamiento" and "Cochera" as different space types

### Requirement: Space tree ordered by weight
The web application SHALL show, under each space of the tree, its child spaces and the access points that lead to it in a single list ordered by the weight of their category, then by position, then by name. The forms of spaces and access points, except for the root, SHALL offer a category selector, set on creation to the default category of the chosen type and following the type until the user chooses one, and an optional position under "advanced".

#### Scenario: Entrance before the elevator and the buildings
- **WHEN** the root of a site has the entrance door of the category Acceso, the elevator of the category Circulación and a building of the category Sector
- **THEN** the tree shows under the root the entrance, then the elevator, then the building with its own children inside it

#### Scenario: Change the weight of an element
- **WHEN** an administrator edits the elevator and chooses the category Acceso
- **THEN** the tree shows the elevator and the entrance ordered by name, both before the building, without reloading the page

#### Scenario: Weight follows the type
- **WHEN** an administrator adding inside a building chooses floor and then common area without touching the category
- **THEN** the category selector shows Nivel and then Común

#### Scenario: Weight chosen by hand
- **WHEN** an administrator chooses the category Sector and then changes the type
- **THEN** the category selector keeps Sector

#### Scenario: Position inside the category
- **WHEN** an administrator gives position 1 to "Segundo subsuelo" under a car park that also has "Primer subsuelo" without position
- **THEN** the tree shows "Segundo subsuelo" before "Primer subsuelo"

#### Scenario: Root without weight field
- **WHEN** an administrator edits the root of the site
- **THEN** the form shows neither the category selector nor the position

### Requirement: Tree categories screen
The web application SHALL offer, from the organization card of the home page, a "tree categories" screen with the name, weight and number of elements of each category, ordered by weight and then by name. Users who manage spaces over the whole organization SHALL be able to create categories and change their name and weight, and delete those created by the organization that no element uses; other users SHALL see the list read-only.

#### Scenario: Change the weight of a category
- **WHEN** an administrator of the organization sets the weight of Común to 2 and then opens the spaces of a site
- **THEN** the common areas appear before the floors under each building

#### Scenario: Create and use a category
- **WHEN** an administrator creates the category "Servicios" with weight 7
- **THEN** it appears in the list and can be chosen in the forms of spaces and doors

#### Scenario: Category that cannot be deleted
- **WHEN** an administrator looks at a default category or one used by some element
- **THEN** the screen offers no deletion and explains why

#### Scenario: Site administrator
- **WHEN** a user who manages spaces only in one site opens the screen
- **THEN** the application shows the categories without any action to create, modify or delete

### Requirement: Operation log screen
The web application SHALL offer, in the organization area, the screen "Registro de operaciones" to every member of the active organization, SHALL show administrators all the operations of the organization and any other member only its own under the title "Tus operaciones", with filters by user, period, site, element type and action, and SHALL show for each entry the previous and new values of its changed fields.

#### Scenario: Administrator filters by user
- **WHEN** an administrator opens the operation log and filters by a guard and the last week
- **THEN** the screen lists the operations of that guard with instant, site, element, action and result, from the newest

#### Scenario: Detail of a change
- **WHEN** the administrator opens the entry of the rename of "Cocheras"
- **THEN** the screen shows the name before "Cocheras" and after "Estacionamiento"

#### Scenario: Correction of a person
- **WHEN** the administrator opens the entry of the correction of a person record
- **THEN** the screen lists the names of the changed fields without values

#### Scenario: Own operations
- **WHEN** a guard opens the operation log
- **THEN** the screen is titled "Tus operaciones", lists only the operations of the guard and offers no filter by user

#### Scenario: Retention
- **WHEN** an administrator changes the retention to 730 days
- **THEN** the screen shows the new retention, and a value outside 30 to 3650 days is marked next to the field

### Requirement: System log screen
The web application SHALL show the platform section to platform operators with the screen "Log de sistema", which lists the system entries with level, instant, process, category, message and reference code, filters them by level, period and reference code, and shows the exception of an entry in its detail.

#### Scenario: Find an error by its reference code
- **WHEN** a platform operator pastes in the filter the reference code that a user copied from "Ocurrió un error inesperado"
- **THEN** the screen lists the entries of that request and the detail shows the exception

#### Scenario: Filter by level
- **WHEN** a platform operator filters by the level error
- **THEN** the screen lists only errors

#### Scenario: Not a platform operator
- **WHEN** an administrator of an organization opens the system log by address
- **THEN** the application shows that the user has no permission for that section and requests no data of it

### Requirement: Space deletion warning
The web application SHALL show, when an administrator of the organization or of the site deletes a space that is not empty, a warning with what the deletion removes according to the deletion preview, SHALL enable the deletion only after the administrator types the name of the space, and SHALL then delete the space with its contents.

#### Scenario: Warning with the contents
- **WHEN** an administrator deletes the car park, which has a gate, a basement, parking 1 and a grant
- **THEN** the dialog warns that 3 spaces, 1 door and 1 permission will be deleted, that devices are unassigned and events are kept, and that this cannot be undone

#### Scenario: Confirm by typing the name
- **WHEN** the administrator types a name different from "Estacionamiento"
- **THEN** the delete button stays disabled, and typing "Estacionamiento" enables it

#### Scenario: Branch removed from the tree
- **WHEN** the administrator confirms
- **THEN** the car park and everything inside it disappear from the tree without reloading, and its parent is chosen

#### Scenario: Empty space
- **WHEN** an administrator deletes a leaf space without access points or permissions
- **THEN** the application asks for the simple confirmation, as before
