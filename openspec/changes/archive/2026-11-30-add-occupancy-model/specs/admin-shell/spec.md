## ADDED Requirements

### Requirement: Groups screen
The web application SHALL show, inside a site and to users who can read access on the whole site, a groups section with each group's name, kind, holder and number of members, and a group detail with its members and roles, occupied spaces, delegations and the permissions of the whole group. Users who can manage access SHALL be able to change all of them. Texts SHALL say "hogar" for household groups and "equipo" for office groups.

#### Scenario: List groups
- **WHEN** an administrator opens the groups section of a site
- **THEN** the application lists each group with its name, kind, holder and number of members

#### Scenario: Permissions of the whole group
- **WHEN** an administrator opens the permissions of a group
- **THEN** the application lists the grants of all members, each with the member and marked as from occupancy or manual

#### Scenario: Transfer the holder role
- **WHEN** an administrator transfers the holder role to another member and confirms
- **THEN** the detail shows the new holder and the previous one as a member

#### Scenario: Office group
- **WHEN** an administrator opens an office group
- **THEN** the texts speak of the members of the team, not of the household

#### Scenario: Read-only users
- **WHEN** a guard opens a group
- **THEN** the application shows the detail without actions to change it

### Requirement: Groups in the person record
The web application SHALL show, in the details of a subject, the groups the subject belongs to with its role in each, linked to the group.

#### Scenario: Groups of a person
- **WHEN** an administrator opens a subject who is the holder of "Familia García" and a member of "Estudio Pérez"
- **THEN** the details show both groups with the roles holder and member
