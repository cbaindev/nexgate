## ADDED Requirements

### Requirement: Property naming
The web application SHALL call a site "propiedad" in every text of its interface, including the navigation, the site selector, empty states, error messages and the type of the root space, SHALL serve the sites section at the address `/propiedades`, and SHALL NOT show the word "sitio" anywhere. Identifiers of the API, such as paths, permissions and error codes, SHALL NOT change.

#### Scenario: Section name
- **WHEN** a user with permission to read sites looks at the navigation
- **THEN** the section is called "Propiedades" and opens the address `/propiedades`

#### Scenario: Old address
- **WHEN** a user opens a saved address under `/sitios`
- **THEN** the application shows the properties section at `/propiedades`, keeping the rest of the address

#### Scenario: Chosen property in the address
- **WHEN** a user chooses a property in a section that works inside a site
- **THEN** the address carries it in the parameter `propiedad`

#### Scenario: Root space type
- **WHEN** a user looks at the root space of a site in the space tree
- **THEN** its type is shown as "Propiedad"

#### Scenario: Catalog without the old name
- **WHEN** the verification of the web application runs
- **THEN** it fails if a text of the Spanish catalog contains the word "sitio"
