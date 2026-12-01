## ADDED Requirements

### Requirement: Occupancy and permissions naming
The web application SHALL call a group "ocupación" and its link to a space "espacio ocupado" in every text, SHALL call the access section "Permisos", SHALL serve them at `ocupaciones` and `permisos` inside a site, SHALL redirect the old addresses keeping the query, and SHALL NOT show the word "grupo". Identifiers of the API SHALL NOT change.

#### Scenario: Section names
- **WHEN** an administrator looks at the sections of a site
- **THEN** they are called "Ocupaciones" and "Permisos" and open the addresses ending in `ocupaciones` and `permisos`

#### Scenario: Old addresses
- **WHEN** a user opens a saved address of a site ending in `grupos?grupo=X` or in `accesos`
- **THEN** the application shows the occupancies section with the occupancy X chosen, or the permissions section

#### Scenario: Grant origin
- **WHEN** an administrator looks at a grant given by an occupancy
- **THEN** its origin reads "Por la ocupación"

#### Scenario: Catalog without the old name
- **WHEN** the verification of the web application runs
- **THEN** it fails if a text of the Spanish catalog contains the word "grupo"
