## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Site selection
**Reason**: Choosing the site in the header of each section is replaced by entering a site once and moving between its sections (D-39).
**Migration**: The behavior moves to `Property navigation` and `Sections of a site by permission`; saved addresses with the parameter `propiedad` are redirected to the address of the site.
